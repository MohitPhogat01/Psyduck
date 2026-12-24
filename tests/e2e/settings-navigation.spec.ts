import { test, expect } from "@playwright/test";

test.use({
  viewport: { width: 390, height: 844 },
  locale: "en-GB",
  timezoneId: "Asia/Kolkata",
  reducedMotion: "reduce",
});

test("settings tools and private journal open their own screens and return to Settings", async ({
  page,
}) => {
  await page.goto("/settings");
  for (const [name, path, back] of [
    ["Medication & water", "/health-reminders", "Back from medication & water"],
    ["Saved places", "/locations", "Back from saved places"],
    ["Home-screen widget", "/widget-setup", "Back from home-screen widget"],
    ["Save a link", "/handle-share", "Back from save a link"],
    ["My cycle", "/my-cycle", "Back from my cycle"],
    ["Backup & restore", "/data-settings", "Back from backup & restore"],
  ]) {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(page.getByRole("tab")).toHaveCount(0);
    await page.getByRole("button", { name: back, exact: true }).click();
    await expect(page).toHaveURL(/\/settings$/);
  }
});

test("daily reminder edits can be kept or discarded without changing the saved schedule", async ({
  page,
}) => {
  await page.goto("/settings");
  await page
    .getByRole("button", { name: "Daily reminders", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Choose a time", exact: true })
    .click();
  await page.getByRole("button", { name: "Weekdays", exact: true }).click();
  await page
    .getByRole("button", { name: "Back from daily reminders", exact: true })
    .click();
  await expect(
    page.getByText("Leave without saving?", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Keep editing", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Sun", exact: true }),
  ).toHaveAttribute("aria-selected", "false");
  await page
    .getByRole("button", { name: "Back from daily reminders", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Discard changes", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Daily reminders", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Off", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText("Repeat on", { exact: true })).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Save reminders", exact: true }),
  ).toBeDisabled();
});
