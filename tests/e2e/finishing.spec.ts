import { test, expect } from "@playwright/test";
import { seedState, makeEntry } from "../../src/lib/model";

test.use({
  locale: "en-GB",
  timezoneId: "Asia/Kolkata",
  reducedMotion: "reduce",
});

test("daily review fits a phone, keeps its footer reachable, and supports completion and reschedule Undo", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-11-24T18:00:00+05:30") });
  const state = seedState("2026-11-24");
  state.entries = Array.from({ length: 9 }, (_, i) =>
    makeEntry("task", {
      id: `review-${i}`,
      title:
        i === 0
          ? "Put away the books and tidy the bedside table"
          : `Task ${i + 1}`,
      due: i === 0 ? "" : "2026-11-24",
    }),
  );
  await page.addInitScript(
    (state) => localStorage.setItem("little-place:v1", JSON.stringify(state)),
    state,
  );
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  await page.getByTestId("evening-review-card").scrollIntoViewIfNeeded();
  await page.screenshot({ path: "artifacts/finished-today-desktop.png" });
  await page
    .getByTestId("evening-review-card")
    .getByRole("button", { name: "Review today", exact: true })
    .click();
  const dialog = page.getByRole("dialog", {
    name: "Review your day",
    exact: true,
  });
  await expect(dialog).toBeVisible();
  await page.screenshot({ path: "artifacts/finished-review-desktop.png" });
  await page.setViewportSize({ width: 320, height: 640 });
  await expect.poll(async () => (await dialog.boundingBox())?.width).toBe(320);
  await expect.poll(async () => (await dialog.boundingBox())?.height).toBe(640);
  const finish = dialog.getByRole("button", {
    name: "Finish review",
    exact: true,
  });
  await expect(finish).toBeInViewport();
  await page.screenshot({ path: "artifacts/finished-review-mobile.png" });
  const first = dialog.getByTestId("review-task-review-0");
  await first.getByRole("checkbox").click();
  await expect(first).toHaveCount(0);
  await dialog.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(first).toBeVisible();
  await first.getByRole("button", { name: "Tomorrow", exact: true }).click();
  await expect(first).toHaveCount(0);
  await dialog.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(first).toBeVisible();
  await dialog.getByTestId("review-task-review-8").scrollIntoViewIfNeeded();
  await expect(finish).toBeInViewport();
  await finish.click();
  await expect(dialog).toHaveCount(0);
});

test("reminder setup adapts to wide and small screens and draft actions stay grouped", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/health-reminders");
  await expect(
    page.getByRole("heading", { name: "Your reminders", exact: true }),
  ).toBeVisible();
  await expect(page.getByTestId("reminder-setup")).toHaveCSS(
    "flex-direction",
    "row",
  );
  await expect(
    page.getByRole("button", { name: "Send test notification", exact: true }),
  ).toHaveCount(0);
  await page.screenshot({ path: "artifacts/finished-reminders-desktop.png" });
  await page.setViewportSize({ width: 320, height: 740 });
  await expect(page.getByTestId("reminder-setup")).toHaveCSS(
    "flex-direction",
    "column",
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.screenshot({ path: "artifacts/finished-reminders-mobile.png" });
  await page.getByRole("button", { name: "Add medicine", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Reminder name", exact: true })
    .fill("Evening reminder");
  const footer = page.getByTestId("draft-footer");
  await footer.scrollIntoViewIfNeeded();
  await expect(
    footer.getByRole("button", { name: "Discard draft", exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: "artifacts/finished-medicine-footer.png" });
  await page.goto("/editor?kind=note");
  await page
    .getByRole("textbox", { name: "Title", exact: true })
    .fill("Weekend ideas");
  await expect(page.getByText("Draft saved", { exact: true })).toBeVisible();
  await footer.scrollIntoViewIfNeeded();
  await expect(footer).toContainText("Private on this device");
  await expect(
    footer.getByRole("button", { name: "Discard draft", exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: "artifacts/finished-note-footer.png" });
});
