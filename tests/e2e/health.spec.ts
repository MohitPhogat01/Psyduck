import { pickTime } from "./time-helper";
import { expect, test } from "@playwright/test";
import {
  defaultSettings,
  medicationSchema,
  seedState,
} from "../../src/lib/model";

test.use({
  reducedMotion: "reduce",
  locale: "en-GB",
  timezoneId: "Asia/Kolkata",
  viewport: { width: 390, height: 844 },
});
const key = "little-place:v1";

test("medicine lists support multiple times, selected days, editing, pausing and removal", async ({
  page,
}) => {
  await page.goto("/health-reminders");
  await expect(page.getByRole("tab")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Send test notification", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Add medicine", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page
    .getByRole("textbox", { name: "Reminder name", exact: true })
    .fill("Daily medicines");
  await page
    .getByRole("textbox", { name: "Medicine list (optional)", exact: true })
    .fill("Medicine A\nMedicine B");
  await page
    .getByRole("switch", { name: "Enable reminder", exact: true })
    .click();
  await pickTime(page, "Time 1", "08:15");
  await page
    .getByRole("button", { name: "Add another time", exact: true })
    .click();
  await pickTime(page, "Time 2", "20:30");
  for (const day of ["Sat", "Sun"])
    await page.getByRole("button", { name: day, exact: true }).click();
  await page.screenshot({
    path: "artifacts/medication-form-mobile.png",
    fullPage: true,
    animations: "disabled",
  });
  await page.setViewportSize({ width: 360, height: 500 });
  await expect(
    page.getByRole("button", { name: "Save reminder", exact: true }),
  ).toBeInViewport();
  await page
    .getByRole("button", { name: "Save reminder", exact: true })
    .click();
  await expect(page.getByTestId("medication-card")).toContainText(
    "08:15 · 20:30",
  );
  await expect(page.getByTestId("medication-card")).toContainText(
    "Mon · Tue · Wed · Thu · Fri",
  );
  await page.reload();
  await expect(page.getByTestId("medication-card")).toContainText("Medicine B");
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(page.getByTestId("medication-card")).toContainText("Paused");
  await page.getByRole("button", { name: "Enable", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Pause", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Edit times", exact: true }).click();
  await page
    .getByRole("button", { name: "Remove time 2", exact: true })
    .click();
  await pickTime(page, "Time 1", "09:00");
  await page
    .getByRole("button", { name: "Save reminder", exact: true })
    .click();
  await expect(page.getByTestId("medication-card")).not.toContainText("20:30");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "artifacts/health-reminders-mobile.png",
    animations: "disabled",
  });
  await page
    .getByRole("button", { name: "Remove Daily medicines", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Remove reminder", exact: true })
    .click();
  await expect(page.getByTestId("medication-card")).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("medication-card")).toHaveCount(0);
});

test("water schedule stays inside chosen hours and general settings preserve health reminders", async ({
  page,
}) => {
  await page.goto("/settings");
  await page
    .getByRole("button", { name: "Medication & water", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Set water reminders", exact: true })
    .click();
  await page
    .getByRole("switch", { name: "Enable water reminders", exact: true })
    .click();
  await pickTime(page, "Start time", "08:00");
  await pickTime(page, "End time", "18:00");
  await page.getByRole("button", { name: "2h", exact: true }).click();
  await expect(page.getByTestId("water-schedule-preview")).toContainText(
    "08:00 · 10:00 · 12:00 · 14:00 · 16:00 · 18:00",
  );
  await page.screenshot({
    path: "artifacts/water-reminders-mobile.png",
    animations: "disabled",
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Save water", exact: true }).click();
  await expect(
    page.getByText("Every 120 minutes, 08:00–18:00. Every day.", {
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Back from medication & water", exact: true })
    .click();
  await expect(page).toHaveURL(/\/settings$/);
  await page
    .getByRole("button", { name: "Daily reminders", exact: true })
    .click();
  await page
    .getByRole("switch", { name: "Evening reviews", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Save reminders", exact: true })
    .click();
  await expect(
    page.getByText("Reminders saved", { exact: true }),
  ).toBeVisible();
  await page.reload();
  const stored = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!),
    key,
  );
  expect(stored.settings.water).toMatchObject({
    enabled: true,
    start: "08:00",
    end: "18:00",
    interval: 120,
  });
  await page
    .getByRole("button", { name: "Back from daily reminders", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Medication & water", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Set water reminders", exact: true })
    .click();
  await page
    .getByRole("switch", { name: "Enable water reminders", exact: true })
    .click();
  await page.getByRole("button", { name: "Save water", exact: true }).click();
  await expect(page.getByText("Off", { exact: true })).toBeVisible();
});

test("invalid or excessive health reminder schedules stay unsaved", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-11-23T06:00:00+05:30") });
  await page.goto("/medicine-reminder");
  await page
    .getByRole("textbox", { name: "Reminder name", exact: true })
    .fill("Medicine");
  for (const day of ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"])
    await page.getByRole("button", { name: day, exact: true }).click();
  await page
    .getByRole("button", { name: "Save reminder", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "choose at least one day",
  );
  await page.goto("/water-reminder");
  await pickTime(page, "End time", "07:00");
  await page.getByRole("button", { name: "Save water", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("end after the start");
  await page
    .getByRole("switch", { name: "Enable water reminders", exact: true })
    .click();
  await pickTime(page, "Start time", "06:00");
  await pickTime(page, "End time", "22:00");
  await page.getByRole("button", { name: "30m", exact: true }).click();
  await page.getByRole("button", { name: "Sun", exact: true }).click();
  await page.getByRole("button", { name: "Save water", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Too many reminder times",
  );
  const stored = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!),
    key,
  );
  expect(stored.settings.medications).toEqual([]);
  expect(stored.settings.water.enabled).toBe(false);
});

test("restoring a backup keeps medicine details and pauses all reminder types", async ({
  page,
}, testInfo) => {
  const state = seedState();
  state.settings = {
    ...defaultSettings,
    review: true,
    water: { ...defaultSettings.water, enabled: true },
    medications: [
      medicationSchema.parse({
        id: "medicine",
        name: "Medicine list",
        medicines: "Medicine A",
        times: ["09:00"],
        enabled: true,
      }),
    ],
  };
  await page.addInitScript(
    ({ state, key }) => {
      if (!localStorage.getItem(key))
        localStorage.setItem(key, JSON.stringify(state));
    },
    { state, key },
  );
  await page.goto("/settings");
  await page
    .getByRole("button", { name: "Backup & restore", exact: true })
    .click();
  const download = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export backup", exact: true })
    .click();
  const path = testInfo.outputPath("health-backup.json");
  await (await download).saveAs(path);
  const chooser = page.waitForEvent("filechooser");
  await page
    .getByRole("button", { name: "Restore backup", exact: true })
    .click();
  await (await chooser).setFiles(path);
  await page
    .getByRole("button", { name: "Replace from backup", exact: true })
    .click();
  await expect(
    page.getByText("Backup restored.", { exact: true }),
  ).toBeVisible();
  await page.reload();
  const stored = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!),
    key,
  );
  expect(stored.settings).toMatchObject({
    review: false,
    water: { enabled: false },
    medications: [
      {
        name: "Medicine list",
        medicines: "Medicine A",
        times: ["09:00"],
        enabled: false,
      },
    ],
  });
});
