import { test, expect } from "@playwright/test";
import { makeEntry, seedState } from "../../src/lib/model";

test.use({
  locale: "en-GB",
  timezoneId: "Asia/Kolkata",
  reducedMotion: "reduce",
});

test("Today shows each task once and limits saved items to pinned and recent entries", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-11-25T09:00:00+05:30") });
  const state = seedState("2026-11-25");
  state.settings.name = "Alex";
  state.entries = [
    makeEntry("task", {
      title: "Book train tickets",
      due: "2026-11-25",
      priority: true,
    }),
    makeEntry("task", { title: "Collect parcel", due: "2026-11-24" }),
    makeEntry("task", { title: "Sort the desk", due: "" }),
    makeEntry("task", { title: "Next month task", due: "2026-12-15" }),
    ...Array.from({ length: 8 }, (_, i) =>
      makeEntry("thing", {
        id: `thing-${i}`,
        title: `Saved item ${i}`,
        location: `Home → Study → Drawer ${i}`,
        pinned: i === 0,
        updatedAt: `2026-11-${String(i + 1).padStart(2, "0")}T10:00:00.000Z`,
      }),
    ),
  ];
  await page.addInitScript((state) => {
    if (!localStorage.getItem("little-place:v1"))
      localStorage.setItem("little-place:v1", JSON.stringify(state));
  }, state);
  await page.setViewportSize({ width: 1440, height: 1050 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Good morning, Alex.", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Today’s tasks", exact: true }),
  ).toHaveCount(1);
  await expect(
    page.getByText("Book train tickets", { exact: true }),
  ).toHaveCount(1);
  await expect(page.getByText("Next month task", { exact: true })).toHaveCount(
    0,
  );
  await expect(page.getByTestId("today-tasks")).toContainText("0 of 3 done");
  await expect(
    page.getByRole("button", { name: "Review today", exact: true }),
  ).toHaveCount(1);
  await expect(
    page.getByRole("button", { name: "Plan today", exact: true }),
  ).toHaveCount(0);
  await expect(page.getByTestId("up-next")).toHaveCount(0);
  const preview = page.getByTestId("today-things");
  await expect(
    preview.getByRole("button", { name: /^Open Saved item/ }),
  ).toHaveCount(3);
  await expect(
    preview.getByRole("button", { name: /^Open Saved item/ }).first(),
  ).toHaveAccessibleName("Open Saved item 0");
  await expect(preview).toContainText("Saved item 7");
  await expect(preview).toContainText("Saved item 6");
  await page.screenshot({
    path: "artifacts/today-focused-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.getByRole("textbox", { name: "Quick task", exact: true }),
  ).toBeInViewport();
  await page.screenshot({
    path: "artifacts/today-focused-mobile.png",
    fullPage: true,
  });
  await page
    .getByRole("textbox", { name: "Quick task", exact: true })
    .fill("Pack headphones");
  await page
    .getByRole("button", { name: "Save quick task", exact: true })
    .click();
  await expect(page.getByText("Pack headphones", { exact: true })).toHaveCount(
    1,
  );
  await page
    .getByRole("checkbox", { name: "Complete Pack headphones", exact: true })
    .click();
  await expect(page.getByTestId("today-tasks")).toContainText("1 of 4 done");
  await page.setViewportSize({ width: 320, height: 740 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page
    .getByRole("button", { name: "View all items", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Find an item", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("textbox", { name: "Find an item", exact: true })
    .fill("Saved item 3");
  await expect(page.getByText("Saved item 3", { exact: true })).toBeVisible();
});

test("empty Today keeps quick capture and item setup usable without empty reminder panels", async ({
  page,
}) => {
  const state = seedState();
  state.entries = [];
  await page.addInitScript((state) => {
    if (!localStorage.getItem("little-place:v1"))
      localStorage.setItem("little-place:v1", JSON.stringify(state));
  }, state);
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");
  await expect(page.getByTestId("up-next")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Save quick task", exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("textbox", { name: "Quick task", exact: true })
    .fill("First task");
  await page
    .getByRole("textbox", { name: "Quick task", exact: true })
    .press("Enter");
  await expect(
    page.getByRole("checkbox", { name: "Complete First task", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Add an item", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Where is it?", exact: true }),
  ).toBeVisible();
});

test("long task lists expand in place and adding a task makes it visible", async ({
  page,
}) => {
  const state = seedState();
  state.entries = Array.from({ length: 12 }, (_, i) =>
    makeEntry("task", { title: `Task ${i + 1}`, due: "", priority: i === 11 }),
  );
  await page.addInitScript((state) => {
    if (!localStorage.getItem("little-place:v1"))
      localStorage.setItem("little-place:v1", JSON.stringify(state));
  }, state);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const list = page.getByTestId("today-tasks");
  await expect(list.getByRole("checkbox")).toHaveCount(5);
  await expect(list.getByRole("checkbox").first()).toHaveAccessibleName(
    "Complete Task 12",
  );
  await page
    .getByRole("button", { name: "Show all 12 tasks", exact: true })
    .click();
  await expect(list.getByRole("checkbox")).toHaveCount(12);
  await page
    .getByRole("button", { name: "Show fewer tasks", exact: true })
    .click();
  await expect(list.getByRole("checkbox")).toHaveCount(5);
  await page
    .getByRole("textbox", { name: "Quick task", exact: true })
    .fill("Newly captured task");
  await page
    .getByRole("button", { name: "Save quick task", exact: true })
    .click();
  await expect(
    list.getByRole("checkbox", {
      name: "Complete Newly captured task",
      exact: true,
    }),
  ).toHaveCount(1);
});

test("Psyduck's speech bubble follows unfinished tasks independently of list filters", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-11-25T09:00:00+05:30") });
  const state = seedState("2026-11-25");
  state.settings.name = "Mohit";
  state.entries = [
    makeEntry("task", { title: "Collect parcel", due: "2026-11-24" }),
    makeEntry("task", {
      title: "Book our train tickets",
      due: "2026-11-25",
      priority: true,
    }),
    makeEntry("task", { title: "Future task", due: "2026-12-20" }),
  ];
  await page.addInitScript((state) => {
    if (!localStorage.getItem("little-place:v1"))
      localStorage.setItem("little-place:v1", JSON.stringify(state));
  }, state);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const bubble = page.getByTestId("psyduck-task-bubble");
  await expect(bubble).toHaveAccessibleName(
    "2 tasks left Next: Book our train tickets",
  );
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(bubble).toContainText("2 tasks left");
  await expect(bubble).toContainText("Next: Book our train tickets");
  await page.getByRole("button", { name: "All", exact: true }).click();
  await page.screenshot({ path: "artifacts/psyduck-bubble-mobile.png" });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({ path: "artifacts/psyduck-bubble-desktop.png" });
  await page
    .getByRole("checkbox", {
      name: "Complete Book our train tickets",
      exact: true,
    })
    .click();
  await expect(bubble).toContainText("1 task left");
  await expect(bubble).toContainText("Next: Collect parcel");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(bubble).toContainText("2 tasks left");
  await page
    .getByRole("checkbox", {
      name: "Complete Book our train tickets",
      exact: true,
    })
    .click();
  await page
    .getByRole("checkbox", { name: "Complete Collect parcel", exact: true })
    .click();
  await expect(bubble).toHaveText("All done for today!");
  await page
    .getByRole("textbox", { name: "Quick task", exact: true })
    .fill(
      "A longer task title that should stay inside the bubble on a small phone screen",
    );
  await page
    .getByRole("button", { name: "Save quick task", exact: true })
    .click();
  await page.setViewportSize({ width: 320, height: 740 });
  await page.clock.setSystemTime(new Date("2026-11-25T22:00:00+05:30"));
  await page.clock.fastForward(30_100);
  await expect(bubble).toContainText("1 task left");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.getByTestId("room-panel").scrollIntoViewIfNeeded();
  await page.screenshot({ path: "artifacts/psyduck-bubble-small-night.png" });
});
