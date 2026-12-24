import { test, expect } from "@playwright/test";
test.use({
  viewport: { width: 390, height: 844 },
  timezoneId: "Asia/Kolkata",
  reducedMotion: "reduce",
});

test("shared chat works without entering a key, reviews before saving, and restores failed messages", async ({
  page,
}) => {
  let status = 200;
  let requestCount = 0;
  await page.route("**/api/chat", async (route) => {
    requestCount++;
    const body = route.request().postDataJSON();
    expect(["Asia/Kolkata", "Asia/Calcutta"]).toContain(body.context.timezone);
    expect(Object.keys(body).sort()).toEqual(["context", "turns"]);
    expect(route.request().headers().authorization).toMatch(/^Bearer .{32,}$/);
    await route.fulfill({
      status,
      json:
        status === 200
          ? {
              reply: "Check your note, then save it.",
              proposals: [
                {
                  kind: "note",
                  title: "Remember the café",
                  note: "Near the station",
                },
              ],
            }
          : { error: "unavailable" },
    });
  });
  await page.goto("/chat");
  await expect(
    page.getByText("Shared AI · Groq / Gemini", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Connect AI", exact: true }),
  ).toHaveCount(0);
  const input = page.getByRole("textbox", {
    name: "Message Psyduck",
    exact: true,
  });
  await input.fill("Remember the café near the station");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  const card = page.getByTestId("ai-proposal");
  await expect(card).toContainText("Remember the café");
  expect(
    await page.evaluate(() =>
      JSON.parse(localStorage.getItem("little-place:v1")!).entries.some(
        (entry: { title: string }) => entry.title === "Remember the café",
      ),
    ),
  ).toBe(false);
  await card.getByRole("button", { name: "Save entry", exact: true }).click();
  await expect(card.getByText("Saved", { exact: true })).toBeVisible();
  await page.screenshot({ path: "artifacts/shared-chat-mobile.png" });
  status = 503;
  await input.fill("Add another note");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Shared chat is unavailable",
  );
  await expect(input).toHaveValue("Add another note");
  expect(requestCount).toBe(2);
  await page
    .getByRole("button", { name: "AI connection", exact: true })
    .click();
  await expect(
    page.getByText("Shared chat is ready", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "API key", exact: true }),
  ).toHaveCount(0);
});
