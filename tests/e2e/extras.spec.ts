import { expect, test, type Page } from "@playwright/test";
import { makeEntry, seedState, type AppState } from "../../src/lib/model";

test.use({
  reducedMotion: "reduce",
  timezoneId: "Asia/Kolkata",
  viewport: { width: 390, height: 844 },
});
const key = "little-place:v1";
async function start(page: Page, state: AppState, route = "/") {
  await page.clock.install({ time: new Date("2026-11-20T10:00:00+05:30") });
  await page.addInitScript(
    ({ key, state }) => {
      if (!localStorage.getItem(key))
        localStorage.setItem(key, JSON.stringify(state));
    },
    { key, state },
  );
  await page.goto(route);
}
async function saved(page: Page): Promise<AppState> {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), key);
}
function emptyState() {
  return { ...seedState("2026-11-20"), entries: [] };
}

test("location entry adds arrows from commas and the Add level button", async ({
  page,
}) => {
  await start(page, emptyState(), "/editor?kind=thing&from=/things");
  await page
    .getByRole("textbox", { name: "Title", exact: true })
    .fill("Spare keys");
  const location = page.getByRole("textbox", {
    name: "Where is it?",
    exact: true,
  });
  await location.fill("Home, Bedroom");
  await expect(page.getByTestId("location-preview")).toContainText(
    "Home → Bedroom",
  );
  await page.getByRole("button", { name: "Add level", exact: true }).click();
  await expect(location).toBeFocused();
  await expect(location).toHaveValue("Home → Bedroom → ");
  await location.pressSequentially("Top drawer");
  await expect(page.getByTestId("location-preview")).toContainText(
    "Home → Bedroom → Top drawer",
  );
  await expect(location).toHaveCSS("outline-width", "0px");
  const border = await location.evaluate(
    (el) => getComputedStyle(el).borderColor,
  );
  await page.getByRole("heading", { name: "New item", exact: true }).click();
  await expect(location).toHaveCSS("border-color", border);
  await page.screenshot({
    path: "artifacts/location-levels-mobile.png",
    animations: "disabled",
  });
  await page.getByRole("button", { name: "Save thing", exact: true }).click();
  await expect(page.getByTestId("item-card")).toContainText(
    "Home → Bedroom → Top drawer",
  );
  await page.reload();
  await expect(page.getByTestId("item-card")).toContainText(
    "Home → Bedroom → Top drawer",
  );
});

test("subtasks save, repeat with fresh steps, and completion can be undone", async ({
  page,
}) => {
  await start(page, emptyState(), "/editor?kind=task");
  await page
    .getByRole("textbox", { name: "Title", exact: true })
    .fill("Plan our trip");
  await page.getByRole("button", { name: "Weekly", exact: true }).click();
  for (const step of ["Choose dates", "Book hotel"]) {
    await page
      .getByRole("textbox", { name: "New subtask", exact: true })
      .fill(step);
    await page.getByRole("button", { name: "Add step", exact: true }).click();
  }
  await page
    .getByRole("checkbox", {
      name: "Complete subtask 1: Choose dates",
      exact: true,
    })
    .click();
  await page.screenshot({
    path: "artifacts/subtasks-mobile.png",
    animations: "disabled",
  });
  await page.getByRole("button", { name: "Save task", exact: true }).click();
  await expect(page.getByText(/1\/2 steps/)).toBeVisible();
  await page
    .getByRole("checkbox", { name: "Complete Plan our trip", exact: true })
    .click();
  await expect.poll(async () => (await saved(page)).entries.length).toBe(2);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(
    page.getByRole("checkbox", { name: "Complete Plan our trip", exact: true }),
  ).toHaveAttribute("aria-checked", "false");
  await expect.poll(async () => (await saved(page)).entries.length).toBe(1);
  await page.reload();
  await expect(page.getByText(/1\/2 steps/)).toBeVisible();
  await page
    .getByRole("checkbox", { name: "Complete Plan our trip", exact: true })
    .click();
  await expect
    .poll(async () =>
      (await saved(page)).entries
        .filter((e) => !e.done)
        .map((e) => e.subtasks.map((s) => s.done)),
    )
    .toEqual([[false, false]]);
});

test("deleting an entry offers undo and restores its details and pin", async ({
  page,
}) => {
  const note = makeEntry("note", {
    title: "Travel checklist",
    note: "Passport and tickets",
    pinned: true,
  });
  await start(page, { ...emptyState(), entries: [note] }, "/saved");
  await page
    .getByRole("button")
    .filter({ hasText: "Travel checklist" })
    .click();
  await page.getByRole("button", { name: "Delete note", exact: true }).click();
  await page.getByRole("button", { name: "Yes, delete", exact: true }).click();
  await expect(page.getByText("Travel checklist", { exact: true })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Unpin Travel checklist", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Passport and tickets", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByText("Travel checklist", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Unpin Travel checklist", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Show pinned entries", exact: true })
    .click();
  await expect(page.getByTestId("saved-card")).toHaveCount(0);
});

test("recent locations, direct move, and item pins work on a small screen", async ({
  page,
}) => {
  const item = makeEntry("thing", {
    title: "Travel bag",
    location: "Bedroom → Wardrobe",
  });
  await start(
    page,
    {
      ...emptyState(),
      entries: [item],
      recentLocations: ["Study → Drawer", "Bedroom → Wardrobe"],
    },
    "/editor?kind=thing&from=/things",
  );
  await page
    .getByRole("textbox", { name: "Title", exact: true })
    .fill("Passport");
  await page
    .getByRole("button", { name: "Use location: Study → Drawer", exact: true })
    .click();
  await page.getByRole("button", { name: "Save thing", exact: true }).click();
  await expect(page).toHaveURL(/\/things$/);
  await page
    .getByRole("button", { name: "Pin Travel bag", exact: true })
    .click();
  await expect(page.getByTestId("item-card").first()).toContainText(
    "Travel bag",
  );
  const card = page.getByTestId("item-card").filter({ hasText: "Passport" });
  await card.getByRole("button", { name: "Move item", exact: true }).click();
  await expect(page).toHaveURL(/\/move-item\?/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("tab")).toHaveCount(0);
  await page
    .getByRole("textbox", { name: "New location", exact: true })
    .fill("Hall, Safe");
  await expect(page.getByTestId("location-preview")).toContainText(
    "Hall → Safe",
  );
  await page.screenshot({
    path: "artifacts/move-item-mobile.png",
    animations: "disabled",
  });
  await page.setViewportSize({ width: 360, height: 500 });
  await expect(
    page.getByRole("button", { name: "Save location", exact: true }),
  ).toBeInViewport();
  await page
    .getByRole("button", { name: "Save location", exact: true })
    .click();
  await expect(card).toContainText("Hall → Safe");
  await page.reload();
  await expect(page.getByTestId("item-card").first()).toContainText(
    "Travel bag",
  );
  await expect(card).toContainText("Hall → Safe");
  await expect
    .poll(async () => (await saved(page)).recentLocations.slice(0, 2))
    .toEqual(["Hall → Safe", "Bedroom → Wardrobe"]);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "artifacts/pinned-items-mobile.png",
    animations: "disabled",
  });
});

test("wish price, priority, bought status and pins persist with useful filters", async ({
  page,
}) => {
  await start(page, emptyState(), "/editor?kind=wish&from=/saved");
  await page
    .getByRole("textbox", { name: "Title", exact: true })
    .fill("Reading lamp");
  await page
    .getByRole("textbox", { name: "Price (optional)", exact: true })
    .fill("₹2,500");
  await page
    .getByRole("switch", { name: "Priority wish", exact: true })
    .click();
  await page.getByRole("button", { name: "Save wish", exact: true }).click();
  await page
    .getByRole("button", { name: "Pin Reading lamp", exact: true })
    .click();
  await page.getByRole("button", { name: "Wishlists", exact: true }).click();
  await expect(page.getByTestId("saved-card")).toContainText("₹2,500");
  await expect(page.getByTestId("saved-card")).toContainText("Priority");
  await page.getByRole("button", { name: "Want", exact: true }).click();
  await page.getByRole("button", { name: "Mark bought", exact: true }).click();
  await expect(page.getByTestId("saved-card")).toHaveCount(0);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.getByTestId("saved-card")).toContainText("Reading lamp");
  await page.getByRole("button", { name: "Mark bought", exact: true }).click();
  await page.getByRole("button", { name: "Bought", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Want again", exact: true }),
  ).toBeVisible();
  await page.clock.fastForward(10_100);
  await expect(
    page.getByRole("button", { name: "Undo", exact: true }),
  ).toHaveCount(0);
  await page.screenshot({
    path: "artifacts/wishlist-details-mobile.png",
    animations: "disabled",
  });
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Unpin Reading lamp", exact: true }),
  ).toBeVisible();
  await expect(page.getByTestId("saved-card")).toContainText("Bought");
  expect((await saved(page)).entries[0]).toMatchObject({
    price: "₹2,500",
    priority: true,
    bought: true,
    pinned: true,
  });
});

test("weekly review reschedules only selected tasks and supports undo", async ({
  page,
}) => {
  const first = makeEntry("task", { title: "Book tickets", due: "2026-11-19" });
  const untouched = makeEntry("task", {
    title: "Fix shelf",
    due: "2026-11-20",
  });
  const future = makeEntry("task", {
    title: "December task",
    due: "2026-12-01",
  });
  await start(
    page,
    { ...emptyState(), entries: [first, untouched, future] },
    "/plans",
  );
  await page
    .getByRole("button", { name: "Weekly review", exact: true })
    .click();
  await expect(
    page.getByRole("checkbox", {
      name: "Carry forward December task",
      exact: true,
    }),
  ).toHaveCount(0);
  await page
    .getByRole("checkbox", { name: "Carry forward Book tickets", exact: true })
    .click();
  await page.getByRole("button", { name: "Friday", exact: true }).click();
  await page.screenshot({
    path: "artifacts/weekly-review-mobile.png",
    animations: "disabled",
  });
  await page.getByRole("button", { name: "Move 1 task", exact: true }).click();
  await expect(
    page.getByRole("checkbox", {
      name: "Carry forward Book tickets",
      exact: true,
    }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("checkbox", {
      name: "Carry forward Fix shelf",
      exact: true,
    }),
  ).toBeVisible();
  await expect
    .poll(async () => (await saved(page)).entries.map((e) => e.due))
    .toEqual(["2026-11-27", "2026-11-20", "2026-12-01"]);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(
    page.getByRole("checkbox", {
      name: "Carry forward Book tickets",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByText("Your chosen tasks have been rescheduled."),
  ).toHaveCount(0);
  await page
    .getByRole("checkbox", { name: "Carry forward Book tickets", exact: true })
    .click();
  await page.getByRole("button", { name: "Move 1 task", exact: true }).click();
  await page.reload();
  await expect(
    page.getByRole("checkbox", {
      name: "Carry forward Book tickets",
      exact: true,
    }),
  ).toHaveCount(0);
  expect(
    (await saved(page)).entries.find((e) => e.id === untouched.id),
  ).toEqual(untouched);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
