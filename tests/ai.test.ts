import { test } from "node:test";
import assert from "node:assert/strict";
import {
  proposalSchema,
  responseSchema,
  validateProposal,
  proposalEntry,
} from "../src/lib/ai/proposals";
import { taskReminderPlan } from "../src/lib/task-reminder-plan";
import {
  makeEntry,
  toggleTask,
  stateSchema,
  seedState,
} from "../src/lib/model";
import { askAI } from "../src/lib/ai/client";

test("AI proposals reject malformed output, unsafe links, missing locations and guessed reminder dates", () => {
  assert.throws(() =>
    responseSchema.parse({
      reply: "Done",
      proposals: [{ kind: "delete", title: "all" }],
    }),
  );
  assert.throws(() =>
    proposalSchema.parse({
      kind: "note",
      title: "Link",
      url: "javascript:alert(1)",
    }),
  );
  assert.throws(() =>
    validateProposal(proposalSchema.parse({ kind: "thing", title: "Keys" })),
  );
  assert.throws(() =>
    validateProposal(
      proposalSchema.parse({ kind: "task", title: "Call", time: "09:00" }),
    ),
  );
  assert.throws(() =>
    validateProposal(
      proposalSchema.parse({
        kind: "task",
        title: "Call",
        due: "2020-01-01",
        time: "09:00",
      }),
    ),
  );
  assert.throws(() =>
    validateProposal(
      proposalSchema.parse({ kind: "medication", title: "Medicine" }),
    ),
  );
  assert.throws(() =>
    validateProposal(
      proposalSchema.parse({
        kind: "water",
        title: "Water",
        waterStart: "21:00",
        waterEnd: "09:00",
      }),
    ),
  );
  const p = validateProposal(
    proposalSchema.parse({
      kind: "thing",
      title: "Keys",
      location: "Home, Hall, Drawer",
    }),
  );
  assert.equal(proposalEntry(p).location, "Home → Hall → Drawer");
});

test("task reminder plans follow completion, recurrence, deletion and rescheduling", () => {
  const task = makeEntry("task", {
    title: "Call Mum",
    due: "2050-01-02",
    reminderTime: "18:00",
    repeat: "daily",
  });
  const now = new Date("2050-01-01T09:00:00");
  assert.equal(taskReminderPlan([task], now)[0].date.getHours(), 18);
  assert.equal(taskReminderPlan([{ ...task, done: true }], now).length, 0);
  assert.equal(taskReminderPlan([], now).length, 0);
  const next = toggleTask([task], task.id, "2050-01-02");
  const plan = taskReminderPlan(next, now);
  assert.equal(plan.length, 1);
  assert.equal(plan[0].date.getDate(), 3);
  assert.equal(plan[0].date.getHours(), 18);
  assert.equal(
    taskReminderPlan([{ ...task, due: "2050-01-05" }], now)[0].date.getDate(),
    5,
  );
  const legacy = seedState();
  const raw = JSON.parse(JSON.stringify(legacy));
  raw.entries.forEach(
    (entry: Record<string, unknown>) => delete entry.reminderTime,
  );
  assert.equal(stateSchema.parse(raw).entries[0].reminderTime, "");
});

test("both AI providers validate results and never expose raw provider errors or keys", async () => {
  const original = globalThis.fetch;
  const controller = new AbortController();
  try {
    let status = 429;
    let requestBody = "";
    let headers: Headers | undefined;
    globalThis.fetch = async (_url, options) => {
      requestBody = String(options?.body);
      headers = new Headers(options?.headers);
      return new Response(
        JSON.stringify({ error: { message: "secret-key-in-provider-error" } }),
        { status },
      );
    };
    await assert.rejects(
      askAI(
        { provider: "groq", key: "private-test-key" },
        [{ role: "user", content: "hello" }],
        controller.signal,
      ),
      /usage limit/,
    );
    assert.equal(headers?.get("Authorization"), "Bearer private-test-key");
    assert.ok(!requestBody.includes("private-test-key"));
    status = 401;
    await assert.rejects(
      askAI(
        { provider: "gemini", key: "private-test-key" },
        [{ role: "user", content: "hello" }],
        controller.signal,
      ),
      /rejected this key/,
    );
    assert.equal(headers?.get("x-goog-api-key"), "private-test-key");
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  { text: '{"reply":"Where do you keep it?","proposals":[]}' },
                ],
              },
            },
          ],
        }),
      );
    const result = await askAI(
      { provider: "gemini", key: "private-test-key" },
      [{ role: "user", content: "Save my keys" }],
      controller.signal,
    );
    assert.equal(result.proposals.length, 0);
  } finally {
    globalThis.fetch = original;
  }
});

test("notification writes are serialized and recover after a failed operation", async () => {
  const { queueNotifications } = await import("../src/lib/notification-queue");
  const events: string[] = [];
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const first = queueNotifications(async () => {
    events.push("task start");
    await gate;
    events.push("task end");
    throw new Error("permission denied");
  });
  const rejected = assert.rejects(first, /permission denied/);
  const second = queueNotifications(async () => {
    events.push("health start");
  });
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(events, ["task start"]);
  release();
  await rejected;
  await second;
  assert.deepEqual(events, ["task start", "task end", "health start"]);
});

test("empty unused days from providers are accepted for notes but never inferred for medication", async () => {
  const original = globalThis.fetch;
  let kind = "note";
  try {
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  reply: "Review this entry.",
                  proposals: [{ kind, title: "Test", days: [] }],
                }),
              },
            },
          ],
        }),
      );
    const credentials = { provider: "groq" as const, key: "private-test-key" };
    const turns = [{ role: "user" as const, content: "Save a note" }];
    const result = await askAI(
      credentials,
      turns,
      new AbortController().signal,
    );
    assert.equal(result.proposals[0].kind, "note");
    kind = "medication";
    await assert.rejects(
      askAI(credentials, turns, new AbortController().signal),
      /incomplete response/,
    );
  } finally {
    globalThis.fetch = original;
  }
});

test("bare acknowledgements are repaired once without changing the Hinglish conversation", async () => {
  const original = globalThis.fetch;
  const turns = [
    {
      role: "user" as const,
      content: "Meri extra razor upar ke bathroom mein red box mein rakhi hai",
    },
  ];
  let calls = 0;
  try {
    globalThis.fetch = async (_url, options) => {
      calls++;
      const request = JSON.parse(String(options?.body));
      assert.deepEqual(request.messages.slice(1), turns);
      if (calls === 2)
        assert.match(
          request.messages[0].content,
          /previous attempt gave only an acknowledgement/,
        );
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify(
                  calls === 1
                    ? { reply: "Got it!", proposals: [] }
                    : {
                        reply: "Jagah check karke save kar lo.",
                        proposals: [
                          {
                            kind: "thing",
                            title: "Extra razor",
                            location: "Upstairs → Bathroom → Red box",
                          },
                        ],
                      },
                ),
              },
            },
          ],
        }),
      );
    };
    const result = await askAI(
      { provider: "groq", key: "test-key" },
      turns,
      new AbortController().signal,
    );
    assert.equal(calls, 2);
    assert.equal(result.proposals[0].location, "Upstairs → Bathroom → Red box");
  } finally {
    globalThis.fetch = original;
  }
});

test("specific Hinglish clarifications are preserved and acknowledgement retries are bounded", async () => {
  const original = globalThis.fetch;
  let calls = 0;
  let reply = "Red box mein kya rakha hai?";
  try {
    globalThis.fetch = async () => {
      calls++;
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [{ text: JSON.stringify({ reply, proposals: [] }) }],
              },
            },
          ],
        }),
      );
    };
    const credentials = { provider: "gemini" as const, key: "test-key" };
    const turns = [
      { role: "user" as const, content: "upar k bathroom me red box me" },
    ];
    const result = await askAI(
      credentials,
      turns,
      new AbortController().signal,
    );
    assert.equal(calls, 1);
    assert.equal(result.reply, reply);
    reply = "Got it!";
    calls = 0;
    await assert.rejects(
      askAI(credentials, turns, new AbortController().signal),
      /didn’t prepare an entry/,
    );
    assert.equal(calls, 2);
  } finally {
    globalThis.fetch = original;
  }
});
