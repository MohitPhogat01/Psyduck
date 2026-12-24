import { test, expect, type Page } from "@playwright/test";
test.use({
  viewport: { width: 390, height: 844 },
  reducedMotion: "reduce",
  timezoneId: "Asia/Kolkata",
  locale: "en-GB",
});
const fakeKey = "test-key-for-mocked-provider-only";
async function connect(page: Page, provider = "Groq") {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Open Psyduck chat", exact: true })
    .click();
  await page
    .getByRole("button", { name: "AI connection", exact: true })
    .click();
  const ownKey = page.getByRole("button", {
    name: "Use my own API key",
    exact: true,
  });
  await ownKey
    .or(page.getByRole("button", { name: "Groq", exact: true }))
    .first()
    .waitFor();
  if (await ownKey.count()) await ownKey.click();
  await page.getByRole("button", { name: provider, exact: true }).click();
  await page
    .getByRole("textbox", { name: "API key", exact: true })
    .fill(fakeKey);
  await page
    .getByRole("button", { name: "Save connection", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Open Psyduck chat", exact: true })
    .click();
}
async function send(page: Page, text: string) {
  await page
    .getByRole("textbox", { name: "Message Psyduck", exact: true })
    .fill(text);
  await page.getByRole("button", { name: "Send message", exact: true }).click();
}
test("chat reviews and edits a timed task before saving, and never stores the API key in app data", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  let requestBody = "";
  await page.route("https://api.groq.com/**", (route) => {
    requestBody = route.request().postData() || "";
    expect(route.request().headers().authorization).toBe(`Bearer ${fakeKey}`);
    return route.fulfill({
      json: {
        choices: [
          {
            message: {
              content: JSON.stringify({
                reply: "Check the time, then save your task.",
                proposals: [
                  {
                    kind: "task",
                    title: "Call Mum",
                    due: "2050-01-02",
                    time: "18:00",
                  },
                ],
              }),
            },
          },
        ],
      },
    });
  });
  await connect(page);
  await send(page, "Call Mum on 2 Jan 2050 at 6 pm, remind me");
  const card = page.getByTestId("ai-proposal");
  await expect(card).toContainText("18:00 reminder");
  expect(
    await page.evaluate(() =>
      JSON.parse(localStorage.getItem("little-place:v1")!).entries.some(
        (e: { title: string }) => e.title === "Call Mum",
      ),
    ),
  ).toBe(false);
  expect(requestBody).not.toContain("Passport & travel documents");
  await card.getByRole("button", { name: "Edit details", exact: true }).click();
  await card
    .getByRole("textbox", { name: "Entry title", exact: true })
    .fill("Call Mum and Dad");
  await card.getByRole("button", { name: "Save entry", exact: true }).click();
  await expect(card.getByText("Saved", { exact: true })).toBeVisible();
  await expect(
    card.getByRole("button", { name: "Save entry", exact: true }),
  ).toHaveCount(0);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("little-place:v1")!).entries.find(
            (e: { title: string }) => e.title === "Call Mum and Dad",
          )?.reminderTime,
      ),
    )
    .toBe("18:00");
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    fakeKey,
  );
  await card
    .getByRole("button", { name: "Open saved entry", exact: true })
    .click();
  await expect(
    page.getByRole("switch", { name: "Task reminder", exact: true }),
  ).toBeChecked();
  await expect(
    page.getByRole("button", { name: "Remind me at: 18:00", exact: true }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test("Gemini quota failure preserves the draft and reminder proposals save only on explicit taps", async ({
  page,
}) => {
  let fail = true;
  await page.route("https://generativelanguage.googleapis.com/**", (route) => {
    expect(route.request().headers()["x-goog-api-key"]).toBe(fakeKey);
    if (fail) return route.fulfill({ status: 429, json: { error: "quota" } });
    return route.fulfill({
      json: {
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    reply: "Review these daily reminders.",
                    proposals: [
                      {
                        kind: "medication",
                        title: "Evening medicine",
                        medicines: "My prescribed tablet",
                        times: ["20:00"],
                        days: [1, 2, 3, 4, 5, 6, 7],
                      },
                      {
                        kind: "water",
                        title: "Water breaks",
                        waterStart: "09:00",
                        waterEnd: "18:00",
                        waterInterval: 60,
                        days: [2, 3, 4, 5, 6],
                      },
                    ],
                  }),
                },
              ],
            },
          },
        ],
      },
    });
  });
  await connect(page, "Gemini");
  const text =
    "My medicine daily at 8 pm and water hourly weekdays 9 am to 6 pm";
  await send(page, text);
  await expect(page.getByRole("alert")).toContainText("usage limit");
  await expect(
    page.getByRole("textbox", { name: "Message Psyduck", exact: true }),
  ).toHaveValue(text);
  fail = false;
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  const cards = page.getByTestId("ai-proposal");
  await expect(cards).toHaveCount(2);
  await cards
    .nth(0)
    .getByRole("button", { name: "Save entry", exact: true })
    .click();
  await cards
    .nth(1)
    .getByRole("button", { name: "Save entry", exact: true })
    .click();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("little-place:v1")!).settings.water
            .enabled,
      ),
    )
    .toBe(true);
  const settings = await page.evaluate(
    () => JSON.parse(localStorage.getItem("little-place:v1")!).settings,
  );
  expect(settings.medications[0].times).toEqual(["20:00"]);
  expect(settings.careHistory).toEqual([]);
  expect(settings.water.days).toEqual([2, 3, 4, 5, 6]);
  await page.screenshot({ path: "artifacts/ai-chat-reminders.png" });
  await page.reload();
  await expect(page.getByText("Using Gemini", { exact: true })).toHaveCount(0);
  await expect(
    page.getByRole("textbox", { name: "Message Psyduck", exact: true }),
  ).toBeVisible();
});

test("raised mascot is centered and chat remains usable at keyboard height", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");
  const button = page.getByRole("button", {
    name: "Open Psyduck chat",
    exact: true,
  });
  const box = await button.boundingBox();
  expect(box!.x + box!.width / 2).toBe(160);
  expect(box!.width).toBeGreaterThanOrEqual(44);
  await page.screenshot({ path: "artifacts/ai-navigation-mobile.png" });
  await button.click({ position: { x: 29, y: 5 } });
  await expect(
    page.getByRole("heading", { name: "Psyduck chat", exact: true }),
  ).toBeVisible();
  await page.setViewportSize({ width: 320, height: 380 });
  await expect(
    page.getByRole("textbox", { name: "Message Psyduck", exact: true }),
  ).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.screenshot({ path: "artifacts/ai-chat-keyboard.png" });
});

test("clarifications retain context and mixed proposals reach the correct sections", async ({
  page,
}) => {
  let calls = 0;
  await page.route("https://api.groq.com/**", (route) => {
    const body = route.request().postDataJSON();
    const response =
      ++calls === 1
        ? { reply: "Where are your keys kept?", proposals: [] }
        : {
            reply: "Here are your entries to review.",
            proposals: [
              {
                kind: "thing",
                title: "Spare keys from chat",
                location: "Home, Wardrobe, Top shelf",
              },
              {
                kind: "note",
                title: "Café from chat",
                note: "Try the café around the corner.",
              },
              {
                kind: "wish",
                title: "Reading lamp from chat",
                price: "₹1500",
                category: "Home",
              },
              {
                kind: "goal",
                title: "Read twelve books from chat",
                due: "2050-12-31",
              },
            ],
          };
    if (calls === 2)
      expect(
        body.messages.filter((m: { role: string }) => m.role === "user"),
      ).toHaveLength(2);
    return route.fulfill({
      json: { choices: [{ message: { content: JSON.stringify(response) } }] },
    });
  });
  await connect(page);
  await send(page, "Save where I keep my spare keys");
  await expect(
    page.getByText("Where are your keys kept?", { exact: true }),
  ).toBeVisible();
  await expect(page.getByTestId("ai-proposal")).toHaveCount(0);
  await send(
    page,
    "Home wardrobe top shelf. Also save the cafe note, a lamp wish for ₹1500 and a goal to read twelve books by December 2050.",
  );
  const cards = page.getByTestId("ai-proposal");
  await expect(cards).toHaveCount(4);
  for (let i = 0; i < 4; i++) {
    await cards
      .nth(i)
      .getByRole("button", { name: "Save entry", exact: true })
      .click();
    await expect(
      cards.nth(i).getByText("Saved", { exact: true }),
    ).toBeVisible();
  }
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("little-place:v1")!).entries.filter(
            (e: { title: string }) => e.title.endsWith("from chat"),
          ).length,
      ),
    )
    .toBe(4);
  const entries = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("little-place:v1")!).entries.filter(
      (e: { title: string }) => e.title.endsWith("from chat"),
    ),
  );
  expect(entries.map((e: { kind: string }) => e.kind).sort()).toEqual([
    "goal",
    "note",
    "thing",
    "wish",
  ]);
  expect(
    entries.find((e: { kind: string }) => e.kind === "thing").location,
  ).toBe("Home → Wardrobe → Top shelf");
  expect(entries.find((e: { kind: string }) => e.kind === "wish").price).toBe(
    "₹1500",
  );
});
