import { pickTime } from "./time-helper";
import { test, expect } from "@playwright/test";
test.use({
  locale: "en-GB",
  reducedMotion: "reduce",
  timezoneId: "Asia/Kolkata",
});

test("tasks, item locations, search, private wishes and reminder preferences persist", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await page
    .getByRole("button", { name: "Add something", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Title", exact: true })
    .fill("Book dentist appointment");
  await page.getByRole("button", { name: "Save task", exact: true }).click();
  await page
    .getByRole("checkbox", { name: "Complete Book dentist appointment" })
    .click();
  await page.reload();
  await expect(
    page.getByRole("checkbox", { name: "Complete Book dentist appointment" }),
  ).toHaveAttribute("aria-checked", "true");

  await page.getByRole("tab", { name: "My things" }).click();
  await page.getByRole("button", { name: "Add a thing", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Title", exact: true })
    .fill("Green notebook");
  await page
    .getByRole("textbox", { name: "Where is it?" })
    .fill("Home → Study → Top drawer");
  await page.getByRole("button", { name: "Save thing", exact: true }).click();
  await page.getByRole("textbox", { name: "Find an item" }).fill("green");
  await page.getByRole("button").filter({ hasText: "Green notebook" }).click();
  await page
    .getByRole("textbox", { name: "Where is it?" })
    .fill("Home → Bedroom → Bookshelf");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(
    page.getByText("Home → Bedroom → Bookshelf", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Search everything" }).click();
  await page
    .getByRole("textbox", { name: "Search your space" })
    .fill("green bookshelf");
  await expect(
    page.getByRole("button").filter({ hasText: "Green notebook" }).last(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close dialog" }).click();

  await page.getByRole("tab", { name: "Saved", exact: true }).click();
  await page.getByRole("button", { name: "Wishlists", exact: true }).click();
  await page
    .getByRole("button", { name: "Add a wish", exact: true })
    .first()
    .click();
  await page
    .getByRole("textbox", { name: "Title", exact: true })
    .fill("Mountain cabin");
  await page
    .getByRole("textbox", { name: "Wishlist", exact: true })
    .fill("Together someday");
  await page.getByRole("button", { name: "Save wish", exact: true }).click();
  await expect(page.getByText("Mountain cabin", { exact: true })).toBeVisible();

  await page
    .getByRole("button", { name: "Settings and reminders", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Daily reminders", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Choose a time", exact: true })
    .click();
  await pickTime(page, "Check-in time", "08:30");
  await page.getByRole("switch", { name: "Evening reviews" }).click();
  await pickTime(page, "End-of-day time", "22:15");
  await page.getByRole("button", { name: "Sun", exact: true }).click();
  await expect(page.getByTestId("reminder-status")).toContainText(
    "No reminders set.",
  );
  await page
    .getByRole("button", { name: "Save reminders", exact: true })
    .click();
  await expect(page).toHaveURL(/\/daily-reminders$/);
  await expect(page.getByTestId("reminder-status")).toContainText(
    "Daily tasks: 08:30",
  );
  await expect(page.getByTestId("reminder-status")).toContainText(
    "End of day: 22:15",
  );
  await expect(
    page.getByText("Preferences saved. Notifications run in the mobile app.", {
      exact: true,
    }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Check-in time: 08:30" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "End-of-day time: 22:15" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Sun", exact: true }),
  ).toHaveAttribute("aria-selected", "false");
  expect(errors).toEqual([]);
});

test("first-open reminder appears once per selected day and survives reload", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-11-20T09:00:00+05:30") });
  await page.goto("/daily-reminders");
  await page
    .getByRole("button", { name: "First app open", exact: true })
    .click();
  await page.getByRole("button", { name: "Weekdays", exact: true }).click();
  await page
    .getByRole("button", { name: "Save reminders", exact: true })
    .click();
  await page.goto("/");
  await expect(
    page.getByRole("dialog", { name: "Plan your day", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close dialog", exact: true }).click();
  await page.goto("/daily-reminders");
  await expect(page.getByTestId("reminder-status")).toContainText(
    "Daily tasks: when you open the app",
  );
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Today’s tasks", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.clock.setSystemTime(new Date("2026-11-21T09:00:00+05:30"));
  await page.clock.fastForward(30_100);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.clock.setSystemTime(new Date("2026-11-23T09:00:00+05:30"));
  await page.clock.fastForward(30_100);
  await expect(
    page.getByRole("dialog", { name: "Plan your day", exact: true }),
  ).toBeVisible();
});

test("mobile layout, validation, quick capture and clearing only examples", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(
    page.getByRole("tab", { name: "Today", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("textbox", { name: "Quick task" })
    .fill("Remember the tickets");
  await page.getByRole("button", { name: "Save quick task" }).click();
  await expect(
    page.getByRole("checkbox", { name: "Complete Remember the tickets" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Clear examples" }).click();
  await expect(
    page.getByRole("checkbox", { name: "Complete Remember the tickets" }),
  ).toBeVisible();
  await expect(page.getByText("Water the plants", { exact: true })).toHaveCount(
    0,
  );
  await page
    .getByRole("button", { name: "Add something", exact: true })
    .click();
  await page.getByRole("button", { name: "Save task", exact: true }).click();
  await expect(
    page.getByText("Add a title and check the details."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Back from editor" }).click();
  await expect(page).toHaveURL(/\/$/);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test("desktop and mobile visual previews", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.goto("/");
  await expect(page.getByText("Today’s tasks")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: "artifacts/desktop.png",
    fullPage: true,
    animations: "disabled",
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(390);
  await expect(
    page.getByRole("tab", { name: "Plans", exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: "artifacts/mobile.png",
    fullPage: true,
    animations: "disabled",
  });
});

test("weekly plans, goal progress, and a backup restore", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "Plans & goals", exact: true }).click();
  await page.getByRole("button", { name: "Add a task", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Title", exact: true })
    .fill("Plan a picnic");
  await page.getByRole("button", { name: "Save task", exact: true }).click();
  await expect(
    page.getByRole("checkbox", { name: "Complete Plan a picnic" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Add a goal", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Title", exact: true })
    .fill("Learn to sketch");
  await page
    .getByRole("textbox", { name: "Progress (%)", exact: true })
    .fill("50");
  await page.getByRole("button", { name: "Save goal", exact: true }).click();
  await expect(page.getByText("50% of the way", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Settings and reminders", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Backup & restore", exact: true })
    .click();
  const downloadPromise = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export backup", exact: true })
    .click();
  const backupPath = testInfo.outputPath("backup.json");
  await (await downloadPromise).saveAs(backupPath);
  const chooserPromise = page.waitForEvent("filechooser");
  await page
    .getByRole("button", { name: "Restore backup", exact: true })
    .click();
  await (await chooserPromise).setFiles(backupPath);
  await page
    .getByRole("button", { name: "Replace from backup", exact: true })
    .click();
  await expect(
    page.getByText("Backup restored.", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Back from backup & restore", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Back from settings", exact: true })
    .click();
  await expect(page).toHaveURL(/\/plans$/);
  await page.reload();
  await expect(
    page.getByRole("checkbox", { name: "Complete Plan a picnic" }),
  ).toBeVisible();
  await expect(
    page.getByText("Learn to sketch", { exact: true }),
  ).toBeVisible();
});

test("settings groups open dedicated screens and save only their own preferences", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/saved");
  await page
    .getByRole("button", { name: "Settings and reminders", exact: true })
    .click();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(
    page.getByRole("heading", { name: "Settings", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("tab")).toHaveCount(0);
  await expect(page.getByRole("textbox")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Save reminders", exact: true }),
  ).toHaveCount(0);
  const reminders = page.getByTestId("settings-group-reminders");
  await expect(reminders.getByRole("button")).toHaveCount(2);
  await expect(reminders).not.toContainText("Saved places");
  await expect(
    page.getByTestId("settings-group-tools").getByRole("button"),
  ).toHaveCount(3);
  await page.screenshot({
    path: "artifacts/settings-mobile.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.screenshot({
    path: "artifacts/settings-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 320, height: 740 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(320);
  await page.getByRole("button", { name: "Profile", exact: true }).click();
  const originalDays = await page.evaluate(
    () => JSON.parse(localStorage.getItem("little-place:v1")!).settings.days,
  );
  await page
    .getByRole("textbox", { name: "Your name", exact: true })
    .fill("Alex");
  await page.getByRole("button", { name: "Save name", exact: true }).click();
  await page
    .getByRole("button", { name: "Dismiss message", exact: true })
    .click();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("little-place:v1")!).settings.name,
      ),
    )
    .toBe("Alex");
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("little-place:v1")!).settings.days,
    ),
  ).toEqual(originalDays);
  await page
    .getByRole("textbox", { name: "Your name", exact: true })
    .fill("Not saved");
  await page
    .getByRole("button", { name: "Back from profile", exact: true })
    .click();
  await expect(
    page.getByText("Leave without saving?", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Keep editing", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Your name", exact: true }),
  ).toHaveValue("Not saved");
  await page
    .getByRole("button", { name: "Back from profile", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Discard changes", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Profile", exact: true }),
  ).toContainText("Alex");
  await page
    .getByRole("button", { name: "Daily reminders", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Choose a time", exact: true })
    .click();
  await pickTime(page, "Check-in time", "08:30");
  await page.getByRole("button", { name: "Weekdays", exact: true }).click();
  await page.screenshot({
    path: "artifacts/settings-reminders-small.png",
    fullPage: true,
  });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(320);
  await page
    .getByRole("button", { name: "Save reminders", exact: true })
    .click();
  await expect(
    page.getByText("Reminders saved", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Sun", exact: true }),
  ).toHaveAttribute("aria-selected", "false");
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("little-place:v1")!).settings.name,
    ),
  ).toBe("Alex");
  await page
    .getByRole("button", { name: "Back from daily reminders", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Daily reminders", exact: true }),
  ).toContainText("08:30");
  await page
    .getByRole("button", { name: "Back from settings", exact: true })
    .click();
  // Reload resets the router stack; the Settings fallback returns to Today.
  await expect(page).toHaveURL(/\/$/);
});

test("search is concise, supports filters, and the page actions scroll away", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByText("little place", { exact: true })).toHaveCount(0);
  await page
    .getByRole("button", { name: "Search everything", exact: true })
    .click();
  const search = page.getByRole("dialog", { name: "Search", exact: true });
  await expect(search).toBeVisible();
  await expect(search.getByText("RECENT", { exact: true })).toBeVisible();
  await expect(
    search.getByText("Search your tasks, things, notes, wishes and goals."),
  ).toHaveCount(0);
  await search
    .getByRole("textbox", { name: "Search your space" })
    .fill("charger");
  await search.getByRole("button", { name: "Things", exact: true }).click();
  await expect(
    search.getByRole("button", { name: "Open Camera charger", exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: "artifacts/search-mobile.png",
    fullPage: true,
    animations: "disabled",
  });
  await search.getByRole("button", { name: "Tasks", exact: true }).click();
  await expect(search.getByText("No results", { exact: true })).toBeVisible();
  await search
    .getByRole("button", { name: "Close dialog", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Clear examples", exact: true })
    .scrollIntoViewIfNeeded();
  const searchButton = page.getByRole("button", {
    name: "Search everything",
    exact: true,
  });
  const rect = await searchButton.boundingBox();
  expect(rect && rect.y + rect.height < 0).toBeTruthy();
});

test("full-screen task drafts survive back and reload; dates and repeat save", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Add something", exact: true })
    .click();
  await expect(page).toHaveURL(/\/editor\?/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("tab")).toHaveCount(0);
  await page
    .getByRole("textbox", { name: "Title", exact: true })
    .fill("A task in progress");
  await page.getByRole("button", { name: "Choose date", exact: true }).click();
  await page.getByRole("button", { name: "Next month", exact: true }).click();
  const date = page.getByRole("button", { name: /^\d{4}-\d{2}-15$/ });
  const selected = await date.getAttribute("aria-label");
  await date.click();
  await page.getByRole("button", { name: "Weekly", exact: true }).click();
  await page.getByRole("button", { name: "Back from editor" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page
    .getByRole("button", { name: "Add something", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Title", exact: true }),
  ).toHaveValue("A task in progress");
  await page.reload();
  await expect(
    page.getByRole("textbox", { name: "Title", exact: true }),
  ).toHaveValue("A task in progress");
  await expect(
    page.getByRole("button", { name: "Weekly", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await page.getByRole("button", { name: "Choose date", exact: true }).click();
  await expect(
    page.getByRole("button", { name: selected!, exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Today", exact: true }).click();
  await page.getByRole("button", { name: "Save task", exact: true }).click();
  await expect(
    page.getByRole("checkbox", { name: "Complete A task in progress" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Add something", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Title", exact: true }),
  ).toHaveValue("");
  await page.screenshot({
    path: "artifacts/editor-task-mobile.png",
    animations: "disabled",
  });
  await page.getByRole("button", { name: "Back from editor" }).click();
  await page
    .getByRole("button", { name: "Edit A task in progress", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Title", exact: true })
    .fill("Discard this change");
  await page
    .getByRole("button", { name: "Discard draft", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Edit A task in progress", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Edit A task in progress", exact: true })
    .click();
  const title = page.getByRole("textbox", { name: "Title", exact: true });
  await title.fill("Temporary change");
  await expect(page.getByText("Draft saved", { exact: true })).toBeVisible();
  await title.fill("A task in progress");
  await page.getByRole("button", { name: "Back from editor" }).click();
  await page
    .getByRole("button", { name: "Edit A task in progress", exact: true })
    .click();
  await expect(title).toHaveValue("A task in progress");
});

test("item, note, wish and goal editors fit a small viewport and expose relevant fields", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/things");
  await page
    .getByRole("button", { name: "Add something", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "New item", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("textbox", { name: "Title", exact: true })
    .fill("Travel adapter");
  await page.getByRole("button", { name: "Save thing", exact: true }).click();
  await expect(
    page.getByText("Add a location so you can find this later."),
  ).toBeVisible();
  await page
    .getByRole("textbox", { name: "Where is it?", exact: true })
    .fill("Study → Bottom drawer");
  await page.screenshot({
    path: "artifacts/editor-item-mobile.png",
    animations: "disabled",
  });
  await page.getByRole("button", { name: "Save thing", exact: true }).click();
  await expect(page).toHaveURL(/\/things$/);
  await page.getByRole("tab", { name: "Saved", exact: true }).click();
  await page.getByRole("button", { name: "Wishlists", exact: true }).click();
  await page
    .getByRole("button", { name: "Add something", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "New wish", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "Wishlist", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Choose date" })).toHaveCount(
    0,
  );
  await page.screenshot({
    path: "artifacts/editor-wish-mobile.png",
    animations: "disabled",
  });
  await page.getByRole("button", { name: "Back from editor" }).click();
  await page.getByRole("button", { name: "Notes", exact: true }).click();
  await page
    .getByRole("button", { name: "Add something", exact: true })
    .first()
    .click();
  await page
    .getByRole("textbox", { name: "Notes", exact: true })
    .fill("A thought worth keeping\nMore space for writing.");
  await page.screenshot({
    path: "artifacts/editor-note-mobile.png",
    animations: "disabled",
  });
  await page.setViewportSize({ width: 320, height: 400 });
  await page.getByRole("button", { name: "More details", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Link (optional)", exact: true })
    .fill("https://example.com");
  const save = page.getByRole("button", { name: "Save note", exact: true });
  await expect(save).toBeInViewport();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await save.click();
  await expect(
    page.getByText("A thought worth keeping", { exact: true }),
  ).toBeVisible();
  await page.goto("/plans");
  await page
    .getByRole("button", { name: "Add something", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Title", exact: true })
    .fill("Grow a small garden");
  await page
    .getByRole("textbox", { name: "Progress (%)", exact: true })
    .fill("150");
  await page.getByRole("button", { name: "Save goal", exact: true }).click();
  await expect(
    page.getByText("Progress must be between 0 and 100."),
  ).toBeVisible();
  await page
    .getByRole("textbox", { name: "Progress (%)", exact: true })
    .fill("30");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "artifacts/editor-goal-mobile.png",
    animations: "disabled",
  });
  await page.getByRole("button", { name: "Save goal", exact: true }).click();
  await expect(page.getByText("30% of the way", { exact: true })).toBeVisible();
});

test("motion-enabled controls tolerate repeated task and filter changes", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const task = page.getByRole("checkbox", {
    name: "Complete Pick up groceries for dinner",
  });
  await task.click();
  await expect(task).toHaveAttribute("aria-checked", "true");
  await task.click();
  await expect(task).toHaveAttribute("aria-checked", "false");
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page.getByRole("button", { name: "All", exact: true }).click();
  await expect(task).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await task.click();
  await expect(task).toHaveAttribute("aria-checked", "true");
  expect(errors).toEqual([]);
});

test("the room follows local time while Today stays open", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-11-20T08:00:00+05:30") });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const room = page.getByTestId("room-window");
  await expect(room).toHaveAttribute("aria-label", /Morning/);
  await page.screenshot({
    path: "artifacts/room-morning.png",
    animations: "disabled",
  });
  for (const [hour, label, file] of [
    ["14", "Afternoon", "afternoon"],
    ["18", "Evening", "dusk"],
    ["22", "Night", "night"],
  ]) {
    await page.clock.setSystemTime(new Date(`2026-11-20T${hour}:00:00+05:30`));
    await page.clock.fastForward(30_100);
    await expect(room).toHaveAttribute("aria-label", new RegExp(label));
    if (hour === "18" || hour === "22") {
      await expect(page.getByTestId("window-lamp")).toBeVisible();
      await expect(page.getByTestId("window-lamp")).toHaveCSS("opacity", "1");
    } else await expect(page.getByTestId("window-lamp")).toHaveCount(0);
    await expect(page.getByTestId("room-panel")).toHaveCSS(
      "background-color",
      hour === "18"
        ? "rgb(113, 87, 74)"
        : hour === "22"
          ? "rgb(48, 59, 59)"
          : "rgb(243, 229, 197)",
    );
    await page.screenshot({
      path: `artifacts/room-${file}.png`,
      animations: "disabled",
    });
  }
  await page.clock.setSystemTime(new Date("2026-11-21T08:00:00+05:30"));
  await page.clock.fastForward(30_100);
  await expect(room).toHaveAttribute("aria-label", /Morning/);
  await expect(page.getByText("Good morning.", { exact: true })).toBeVisible();
});

test("morning curtains settle, completion opens the window, and reduced motion stops the breeze", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.install({ time: new Date("2026-11-20T08:00:00+05:30") });
  await page.goto("/");
  const curtain = page.getByTestId("window-curtain");
  await expect(curtain).toBeVisible();
  await expect
    .poll(() =>
      curtain.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a),
    )
    .toBeCloseTo(0.24, 2);
  await page
    .getByRole("button", { name: "Clear examples", exact: true })
    .click();
  await expect(page.getByTestId("room-window")).not.toHaveAttribute(
    "aria-label",
    /window is open/,
  );
  await page
    .getByRole("textbox", { name: "Quick task" })
    .fill("One last thing");
  await page.getByRole("textbox", { name: "Quick task" }).press("Enter");
  const sash = page.getByTestId("window-sash");
  const before = await sash.evaluate((el) => getComputedStyle(el).transform);
  await page.getByRole("checkbox", { name: "Complete One last thing" }).click();
  await expect(page.getByTestId("room-window")).toHaveAttribute(
    "aria-label",
    /window is open/,
  );
  await expect
    .poll(() => sash.evaluate((el) => getComputedStyle(el).transform))
    .not.toBe(before);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect
    .poll(() =>
      curtain.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).b),
    )
    .toBe(0);
  await page.clock.fastForward(4000);
  await expect
    .poll(() =>
      curtain.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).b),
    )
    .toBe(0);
  await expect(
    page.getByText("All done for today!", { exact: true }),
  ).toBeVisible();
  await page.getByTestId("room-window").scrollIntoViewIfNeeded();
  await page.screenshot({
    path: "artifacts/room-complete.png",
    animations: "disabled",
  });
  await page.getByRole("checkbox", { name: "Complete One last thing" }).click();
  await expect(page.getByTestId("room-window")).not.toHaveAttribute(
    "aria-label",
    /window is open/,
  );
  expect(errors).toEqual([]);
});

test("mobile headings have one contextual add action and notes keep their warm writing surface usable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const [route, heading, add] of [
    ["things", "Saved places", "Add item"],
    ["saved", "Notes & wishlists", "Add note"],
    ["plans", "Plans & goals", "Add goal"],
  ]) {
    await page.goto(`/${route}`);
    await expect(
      page.getByRole("heading", { name: heading, exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Add something", exact: true }),
    ).toHaveText(add);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: `artifacts/${route}-compact-mobile.png`,
      animations: "disabled",
    });
  }
  await page.goto("/saved");
  await page
    .getByRole("button", { name: "Add something", exact: true })
    .click();
  await expect(page.getByTestId("writing-light")).toBeVisible();
  await expect(page.getByTestId("writing-glow")).toHaveCSS("opacity", "1");
  await page
    .getByRole("textbox", { name: "Notes", exact: true })
    .fill("A quiet thought\nAn unhurried place to write.");
  await page.setViewportSize({ width: 320, height: 360 });
  await expect(
    page.getByRole("button", { name: "Save note", exact: true }),
  ).toBeInViewport();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "artifacts/writing-light-mobile.png",
    animations: "disabled",
  });
  await page.getByRole("button", { name: "Save note", exact: true }).click();
  await expect(
    page.getByText("A quiet thought", { exact: true }),
  ).toBeVisible();
});
