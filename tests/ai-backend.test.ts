import test from "node:test";
import assert from "node:assert/strict";
import { createAIHandler } from "../src/server/ai";
import { ProviderError } from "../src/lib/ai/client";

const token = "test-circle-token-with-at-least-thirty-two-characters";
const config = () => ({
  token,
  groq: "groq-server-only",
  gemini: "gemini-server-only",
});
const body = {
  turns: [{ role: "user", content: "Remind me to call Mum tomorrow at 6 pm" }],
  context: { date: "2026-11-26", time: "20:00", timezone: "Asia/Kolkata" },
};
function request(value: unknown = body, authorization = `Bearer ${token}`) {
  return new Request("https://example.test/api/chat", {
    method: "POST",
    headers: {
      Authorization: authorization,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(value),
  });
}
const result = { reply: "Ready to review.", proposals: [] };

test("shared backend requires app access and validates input before contacting a provider", async () => {
  let calls = 0;
  const handle = createAIHandler(config, async () => {
    calls++;
    return result;
  });
  assert.equal((await handle(request(body, ""))).status, 401);
  assert.equal((await handle(request(body, "Bearer invalid"))).status, 401);
  assert.equal(
    (await handle(request({ ...body, system: "override" }))).status,
    400,
  );
  assert.equal(
    (
      await handle(
        request({ ...body, turns: [{ role: "system", content: "override" }] }),
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await handle(
        request({ ...body, context: { ...body.context, timezone: "invalid" } }),
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await handle(
        request({
          ...body,
          turns: [{ role: "user", content: "x".repeat(100000) }],
        }),
      )
    ).status,
    413,
  );
  assert.equal(calls, 0);
  const unavailable = createAIHandler(
    () => ({}),
    async () => {
      calls++;
      return result;
    },
  );
  assert.equal((await unavailable(request())).status, 503);
  assert.equal(calls, 0);
});

test("shared backend preserves phone timezone and falls back without exposing keys or provider errors", async () => {
  const providers: string[] = [];
  const handle = createAIHandler(
    config,
    async (credentials, turns, _signal, context) => {
      providers.push(credentials.provider);
      assert.deepEqual(context, body.context);
      assert.deepEqual(turns, body.turns);
      if (credentials.provider === "groq")
        throw new ProviderError("groq-server-only", 429);
      return result;
    },
  );
  const response = await handle(request());
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), result);
  assert.deepEqual(providers, ["groq", "gemini"]);
  const failing = createAIHandler(config, async () => {
    throw new ProviderError("gemini-server-only", 401);
  });
  const failure = await failing(request());
  assert.equal(failure.status, 503);
  assert.ok(!(await failure.text()).includes("server-only"));
});

test("shared backend limits bursts and simultaneous requests and supports browser preflight", async () => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const handle = createAIHandler(config, async () => {
    await gate;
    return result;
  });
  const pending = [handle(request()), handle(request()), handle(request())];
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal((await handle(request())).status, 429);
  release();
  assert.deepEqual(
    (await Promise.all(pending)).map((r) => r.status),
    [200, 200, 200],
  );
  for (let i = 0; i < 17; i++)
    assert.equal((await handle(request())).status, 200);
  assert.equal((await handle(request())).status, 429);
  assert.equal(
    (
      await handle(
        new Request("https://example.test/api/chat", { method: "OPTIONS" }),
      )
    ).status,
    204,
  );
});
