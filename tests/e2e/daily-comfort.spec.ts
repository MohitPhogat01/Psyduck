import { test, expect } from "@playwright/test";
import { makeEntry, seedState, medicationSchema } from "../../src/lib/model";
import { pickTime } from "./time-helper";
test.use({
  viewport: { width: 390, height: 844 },
  locale: "en-GB",
  timezoneId: "Asia/Kolkata",
  reducedMotion: "reduce",
});
test("reminder drafts survive Back, reload, and discard without enabling notifications", async ({
  page,
}) => {
  await page.goto("/health-reminders");
  await page.getByRole("button", { name: "Add medicine", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Reminder name", exact: true })
    .fill("My unfinished medicine");
  await pickTime(page, "Time 1", "08:45");
  await page
    .getByRole("button", { name: "Back from medication reminder", exact: true })
    .click();
  await page.getByRole("button", { name: "Add medicine", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Reminder name", exact: true }),
  ).toHaveValue("My unfinished medicine");
  await expect(
    page.getByRole("button", { name: "Time 1: 08:45", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("textbox", { name: "Reminder name", exact: true }),
  ).toHaveValue("My unfinished medicine");
  await page
    .getByRole("button", { name: "Discard draft", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Reminder name", exact: true }),
  ).toHaveValue("");
  await page.goto("/water-reminder");
  await pickTime(page, "Start time", "07:30");
  await page.getByRole("button", { name: "1h", exact: true }).click();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Start time: 07:30", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "1h", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("little-place:v1")!),
  );
  expect(stored.settings.medications).toEqual([]);
  expect(stored.settings.water.enabled).toBe(false);
});
test("Up next records explicit medication actions and water pauses persist", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-11-21T10:00:00+05:30") });
  const state = seedState("2026-11-21");
  state.settings.medications = [
    medicationSchema.parse({
      id: "med",
      name: "Morning medicine",
      enabled: true,
      times: ["09:00", "20:00"],
    }),
  ];
  state.settings.water = { ...state.settings.water, enabled: true };
  await page.addInitScript((state) => {
    if (!localStorage.getItem("little-place:v1"))
      localStorage.setItem("little-place:v1", JSON.stringify(state));
  }, state);
  await page.goto("/");
  const next = page.getByTestId("up-next");
  await expect(next).toContainText("Morning medicine");
  await page.reload();
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("little-place:v1")!).settings
          .careHistory,
    ),
  ).toEqual([]);
  await next.getByRole("button", { name: "Taken", exact: true }).click();
  await expect(
    next.getByRole("button", { name: "Taken", exact: true }),
  ).toHaveCount(0);
  await next
    .getByRole("button", { name: "Pause for today", exact: true })
    .click();
  await expect(next).toContainText("Water reminders are paused for today.");
  await page.reload();
  await expect(next).toContainText("Water reminders are paused for today.");
  await next
    .getByRole("button", { name: "Reminder history", exact: true })
    .click();
  await expect(page.getByText("Taken", { exact: true })).toHaveCount(1);
  await expect(
    page.getByText("Morning medicine", { exact: true }),
  ).toBeVisible();
});
test("location levels suggest only matching children and renaming updates every item", async ({
  page,
}) => {
  const state = seedState();
  state.entries = [
    makeEntry("thing", {
      title: "Scarf",
      location: "Home → Bedroom → Wardrobe",
    }),
    makeEntry("thing", { title: "Shoes", location: "Home → Bedroom → Drawer" }),
    makeEntry("thing", {
      title: "Spare cables",
      location: "Office → Bedroom → Cabinet",
    }),
  ];
  await page.addInitScript((state) => {
    if (!localStorage.getItem("little-place:v1"))
      localStorage.setItem("little-place:v1", JSON.stringify(state));
  }, state);
  await page.goto("/editor?kind=thing");
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await page.getByRole("button", { name: "Bedroom", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Wardrobe", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Cabinet", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Wardrobe", exact: true }).click();
  await expect(page.getByTestId("location-preview")).toContainText(
    "Home → Bedroom → Wardrobe",
  );
  await page.goto("/locations");
  await page
    .getByRole("button", { name: "Home → Bedroom", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "New place name", exact: true })
    .fill("Guest room");
  await page.getByRole("button", { name: "Rename place", exact: true }).click();
  await expect(
    page.getByRole("button", {
      name: "Home → Guest room → Wardrobe",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: "Office → Bedroom → Cabinet",
      exact: true,
    }),
  ).toBeVisible();
});
test("shared links require a title and destination review before saving", async ({
  page,
}) => {
  await page.goto("/handle-share");
  await page
    .getByRole("textbox", { name: "Link or shared text", exact: true })
    .fill("A comfy chair\nhttps://example.com/chair");
  await expect(
    page.getByRole("textbox", { name: "Title", exact: true }),
  ).toHaveValue("A comfy chair");
  await page.getByRole("button", { name: "Notes", exact: true }).click();
  await page.reload();
  await expect(
    page.getByRole("textbox", { name: "Title", exact: true }),
  ).toHaveValue("A comfy chair");
  expect(
    await page.evaluate(() =>
      JSON.parse(localStorage.getItem("little-place:v1")!).entries.some(
        (e: { title: string }) => e.title === "A comfy chair",
      ),
    ),
  ).toBe(false);
  await page.getByRole("button", { name: "Save link", exact: true }).click();
  await expect(page).toHaveURL(/\/saved$/);
  const entry = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("little-place:v1")!).entries.find(
      (e: { title: string }) => e.title === "A comfy chair",
    ),
  );
  expect(entry.kind).toBe("note");
  expect(entry.url).toBe("https://example.com/chair");
});
test("small screens, keyboard-height viewport, larger text and quiet input styling", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await page.goto("/medicine-reminder");
  const input = page.getByRole("textbox", {
    name: "Reminder name",
    exact: true,
  });
  await input.fill("Medicine with a longer name");
  await expect(input).toBeFocused();
  expect(await input.evaluate((el) => getComputedStyle(el).outlineWidth)).toBe(
    "0px",
  );
  // Web text enlargement exercises wrapping; actual Dynamic Type/TalkBack needs a device.
  await page.evaluate(() => {
    for (const element of document.querySelectorAll<HTMLElement>(
      "[dir='auto']",
    )) {
      const size = parseFloat(getComputedStyle(element).fontSize);
      element.style.fontSize = `${size * 1.6}px`;
      element.style.lineHeight = "1.45";
    }
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await expect(
    page.getByRole("button", { name: "Save reminder", exact: true }),
  ).toBeInViewport();
  const days = page.getByRole("button", { name: "Mon", exact: true });
  await days.scrollIntoViewIfNeeded();
  const box = await days.boundingBox();
  expect(box!.width).toBeGreaterThanOrEqual(44);
  expect(box!.height).toBeGreaterThanOrEqual(44);
  await page.screenshot({
    path: "artifacts/reminder-small-large-text.png",
    fullPage: true,
  });
  await page.goto("/water-reminder");
  await pickTime(page, "Start time", "06:30");
  await expect(
    page.getByRole("button", { name: "Start time: 06:30", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
