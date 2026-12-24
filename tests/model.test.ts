import { dayKey } from "../src/lib/model";
import test from "node:test";
import assert from "node:assert/strict";
import {
  addDays,
  dateSchema,
  defaultSettings,
  makeEntry,
  matches,
  reminderSpecs,
  seedState,
  settingsSchema,
  stateSchema,
  toggleTask,
  nextWeekStart,
  weeklyUnfinished,
  recentPlaces,
  medicationSchema,
  waterSchema,
} from "../src/lib/model";
import {
  notificationPlan,
  pausedReminders,
  replaceNotificationPlan,
  waterTimes,
  addedNotifications,
} from "../src/lib/notification-plan";
import { entryChanges, undoEntries } from "../src/lib/undo";
import { formatLocation } from "../src/lib/locations";

test("location levels get arrows without splitting multi-word place names", () => {
  assert.equal(
    formatLocation(" Home, Bedroom, Wardrobe, Top shelf "),
    "Home → Bedroom → Wardrobe → Top shelf",
  );
  assert.equal(
    formatLocation("Home > Study -> Cable box"),
    "Home → Study → Cable box",
  );
  assert.equal(
    formatLocation("Living room → Side table → "),
    "Living room → Side table",
  );
  assert.equal(
    formatLocation("Living room side table"),
    "Living room side table",
  );
  assert.equal(formatLocation(", → >"), "");
});

test("calendar arithmetic crosses months, leap days and year boundaries", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2028-02-28", 1), "2028-02-29");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(dateSchema.safeParse("2026-02-30").success, false);
  assert.equal(dateSchema.safeParse("2028-02-29").success, true);
  assert.equal(dateSchema.safeParse("2026-13-01").success, false);
});
test("search matches multiple words across locations, notes and titles", () => {
  const item = makeEntry("thing", {
    title: "Camera charger",
    location: "Study → Cable box",
    note: "Battery adapter",
  });
  assert.ok(matches(item, "  STUDY adapter "));
  assert.ok(matches(item, "charger box"));
  assert.ok(!matches(item, "kitchen"));
});
test("completed recurring tasks produce one future occurrence, even after undo and re-completion", () => {
  const item = makeEntry("task", {
    title: "Read",
    repeat: "daily",
    due: "2026-11-19",
  });
  let entries = toggleTask([item], item.id, "2026-11-19");
  assert.equal(entries.length, 2);
  assert.equal(entries[1].due, "2026-11-20");
  assert.equal(entries[1].done, false);
  assert.equal(item.done, false, "does not mutate the original task");
  entries = toggleTask(entries, item.id, "2026-11-19");
  entries = toggleTask(entries, item.id, "2026-11-19");
  assert.equal(entries.length, 2);
});
test("overdue and future recurring tasks schedule after the later of due date and today", () => {
  const overdue = makeEntry("task", { repeat: "weekly", due: "2026-01-01" });
  assert.equal(
    toggleTask([overdue], overdue.id, "2026-11-19")[1].due,
    "2026-11-26",
  );
  const future = makeEntry("task", { repeat: "daily", due: "2026-11-25" });
  assert.equal(
    toggleTask([future], future.id, "2026-11-19")[1].due,
    "2026-11-26",
  );
});
test("selected reminder days and times map to native weekly triggers", () => {
  const specs = reminderSpecs({
    ...defaultSettings,
    checkin: "scheduled",
    checkinTime: "07:45",
    review: true,
    reviewTime: "22:10",
    days: [2, 6],
  });
  assert.equal(specs.length, 4);
  assert.deepEqual(specs[0], {
    id: "little-place-checkin-2",
    weekday: 2,
    hour: 7,
    minute: 45,
    kind: "checkin",
  });
  assert.deepEqual(specs[3], {
    id: "little-place-review-6",
    weekday: 6,
    hour: 22,
    minute: 10,
    kind: "review",
  });
  assert.equal(reminderSpecs(defaultSettings).length, 0);
  assert.equal(
    reminderSpecs({ ...defaultSettings, checkin: "open" }).length,
    0,
  );
});
test("reminder input rejects impossible times and empty or duplicate weekday selections", () => {
  for (const patch of [
    { checkinTime: "25:00" },
    { reviewTime: "12:60" },
    { days: [] },
    { days: [2, 2] },
    { days: [8] },
  ]) {
    assert.equal(
      settingsSchema.safeParse({ ...defaultSettings, ...patch }).success,
      false,
    );
  }
});
test("backups round-trip and reject corrupt, duplicate, or unsupported data", () => {
  const state = seedState("2026-11-19");
  assert.deepEqual(stateSchema.parse(JSON.parse(JSON.stringify(state))), state);
  assert.equal(stateSchema.safeParse({ ...state, version: 2 }).success, false);
  assert.equal(
    stateSchema.safeParse({
      ...state,
      entries: [state.entries[0], state.entries[0]],
    }).success,
    false,
  );
  assert.equal(
    stateSchema.safeParse({
      ...state,
      entries: [{ ...state.entries[0], updatedAt: "invalid" }],
    }).success,
    false,
  );
});

test("room follows local daylight boundaries, including midnight", async () => {
  const { dayPhase } = await import("../src/lib/room");
  for (const [hour, phase] of [
    [0, "night"],
    [4, "night"],
    [5, "morning"],
    [11, "morning"],
    [12, "afternoon"],
    [16, "afternoon"],
    [17, "dusk"],
    [19, "dusk"],
    [20, "night"],
    [23, "night"],
  ] as const) {
    assert.equal(dayPhase(hour), phase);
  }
});

test("open-window completion includes overdue and undated work but excludes future work", async () => {
  const { dayIsComplete } = await import("../src/lib/room");
  const today = "2026-11-20";
  const finished = makeEntry("task", { due: today, done: true });
  assert.equal(dayIsComplete([], today), false);
  assert.equal(dayIsComplete([makeEntry("note")], today), false);
  assert.equal(dayIsComplete([finished], today), true);
  assert.equal(
    dayIsComplete([finished, makeEntry("task", { due: "2026-11-19" })], today),
    false,
  );
  assert.equal(
    dayIsComplete([finished, makeEntry("task", { due: "" })], today),
    false,
  );
  assert.equal(
    dayIsComplete([finished, makeEntry("task", { due: "2026-11-21" })], today),
    true,
  );
  assert.equal(
    dayIsComplete(
      [
        makeEntry("task", {
          due: "2026-11-19",
          done: true,
          updatedAt: "2026-11-19T12:00:00.000Z",
        }),
      ],
      today,
    ),
    false,
  );
  assert.equal(
    dayIsComplete(
      [
        makeEntry("task", {
          due: "2026-11-19",
          done: true,
          updatedAt: "2026-11-20T12:00:00.000Z",
        }),
      ],
      today,
    ),
    true,
  );
  assert.equal(
    dayIsComplete([makeEntry("task", { due: "", done: true })], today),
    true,
  );
});

test("old backups gain optional entry fields without losing existing data", () => {
  const original = seedState("2026-11-20");
  const old = JSON.parse(JSON.stringify(original));
  delete old.recentLocations;
  for (const entry of old.entries) {
    for (const key of ["subtasks", "pinned", "price", "bought"])
      delete entry[key];
  }
  assert.deepEqual(stateSchema.parse(old), original);
  const enhanced = makeEntry("wish", {
    price: "₹2,500",
    priority: true,
    bought: true,
    pinned: true,
  });
  const task = makeEntry("task", {
    subtasks: [{ id: "step", title: "Book hotel", done: true }],
  });
  const state = {
    ...original,
    entries: [enhanced, task],
    recentLocations: ["Home → Study"],
  };
  assert.deepEqual(stateSchema.parse(JSON.parse(JSON.stringify(state))), state);
});

test("undo restores deletions and completion without losing unrelated additions", () => {
  const task = makeEntry("task", {
    title: "Book trip",
    repeat: "weekly",
    subtasks: [{ id: "step", title: "Pick dates", done: true }],
  });
  const note = makeEntry("note", { title: "Keep me" });
  const completed = toggleTask([task], task.id, "2026-11-20");
  assert.equal(
    completed[1].subtasks[0].done,
    false,
    "next occurrence starts with unchecked steps",
  );
  assert.deepEqual(
    undoEntries([...completed, note], entryChanges([task], completed)),
    [task, note],
  );
  const deleted = entryChanges([task, note], [note]);
  const editedNote = { ...note, note: "A later edit" };
  assert.deepEqual(undoEntries([editedNote], deleted), [task, editedNote]);
});

test("undo never overwrites later changes to an affected task or generated occurrence", () => {
  const task = makeEntry("task", { repeat: "daily" });
  const completed = toggleTask([task], task.id, "2026-11-20");
  const changes = entryChanges([task], completed);
  const later = [completed[0], { ...completed[1], note: "New information" }];
  assert.strictEqual(undoEntries(later, changes), later);
});

test("weekly review includes only unfinished work through Sunday and defaults to next Monday", () => {
  assert.equal(nextWeekStart("2026-11-20"), "2026-11-23");
  assert.equal(nextWeekStart("2026-11-22"), "2026-11-23");
  assert.equal(nextWeekStart("2026-11-23"), "2026-11-30");
  assert.equal(nextWeekStart("2026-12-31"), "2027-01-04");
  const overdue = makeEntry("task", { due: "2026-11-01" });
  const undated = makeEntry("task");
  const sunday = makeEntry("task", { due: "2026-11-22" });
  const nextWeek = makeEntry("task", { due: "2026-11-23" });
  const done = makeEntry("task", { due: "2026-11-20", done: true });
  assert.deepEqual(
    weeklyUnfinished(
      [overdue, undated, sunday, nextWeek, done, makeEntry("note")],
      "2026-11-20",
    ),
    [overdue, undated, sunday],
  );
});

test("recent places prioritize saved history, deduplicate and fall back to recently edited items", () => {
  const state = seedState("2026-11-20");
  state.entries = [
    makeEntry("thing", {
      location: "Kitchen",
      updatedAt: "2026-11-19T09:00:00.000Z",
    }),
    makeEntry("thing", {
      location: "Study",
      updatedAt: "2026-11-20T09:00:00.000Z",
    }),
    makeEntry("thing", { location: "Kitchen" }),
  ];
  state.recentLocations = ["Old cupboard", "Study"];
  assert.deepEqual(recentPlaces(state), ["Old cupboard", "Study", "Kitchen"]);
});

test("medication and water schedules use chosen days and times without night alerts", () => {
  const med = medicationSchema.parse({
    id: "med",
    name: "Morning medicines",
    medicines: "Medicine A\nMedicine B",
    times: ["08:15", "20:30"],
    days: [2, 6],
    enabled: true,
  });
  const water = waterSchema.parse({
    enabled: true,
    start: "08:30",
    end: "18:00",
    interval: 120,
  });
  assert.deepEqual(waterTimes(water), [
    "08:30",
    "10:30",
    "12:30",
    "14:30",
    "16:30",
  ]);
  const plan = notificationPlan({
    ...defaultSettings,
    medications: [med],
    water,
    review: true,
  });
  const medicines = plan.filter((p) => p.kind === "medication");
  assert.equal(medicines.length, 4);
  assert.deepEqual(
    medicines.map((p) => [p.weekday, p.hour, p.minute]),
    [
      [2, 8, 15],
      [6, 8, 15],
      [2, 20, 30],
      [6, 20, 30],
    ],
  );
  assert.equal(medicines[0].body, "Medicine A\nMedicine B");
  assert.ok(medicines.every((p) => p.sound));
  assert.ok(
    plan
      .filter((p) => p.kind === "water")
      .every((p) => p.weekday === undefined && p.hour >= 8 && p.hour <= 18),
  );
  assert.equal(
    plan.filter((p) => p.kind === "review").length,
    1,
    "every-day schedules use one repeating daily trigger",
  );
  assert.equal(new Set(plan.map((p) => p.id)).size, plan.length);
  assert.equal(
    notificationPlan(
      pausedReminders({ ...defaultSettings, medications: [med], water }),
    ).length,
    0,
  );
});

test("invalid medicine times and excessive water schedules are rejected", () => {
  for (const times of [[], ["25:00"], ["09:00", "09:00"]])
    assert.equal(
      medicationSchema.safeParse({ id: "med", name: "Medicine", times })
        .success,
      false,
    );
  for (const value of [
    { start: "21:00", end: "09:00" },
    { start: "09:00", end: "09:00" },
    { interval: 0 },
    { days: [] },
  ])
    assert.equal(waterSchema.safeParse(value).success, false);
  assert.throws(
    () =>
      notificationPlan(
        {
          ...defaultSettings,
          water: waterSchema.parse({
            enabled: true,
            start: "06:00",
            end: "22:00",
            interval: 30,
            days: [2, 3, 4, 5, 6],
          }),
        },
        new Date(2026, 10, 23, 6, 0),
      ),
    /Too many reminder times/,
  );
});

test("older settings default health reminders off, and restore keeps details but pauses all alerts", () => {
  const old = { ...defaultSettings } as Partial<typeof defaultSettings>;
  delete old.medications;
  delete old.water;
  const restored = settingsSchema.parse(old);
  assert.deepEqual(restored.medications, []);
  assert.equal(restored.water.enabled, false);
  const med = medicationSchema.parse({
    id: "med",
    name: "Medicine",
    times: ["09:00"],
    enabled: true,
  });
  const paused = pausedReminders({
    ...restored,
    medications: [med],
    water: { ...restored.water, enabled: true },
    checkin: "scheduled",
    review: true,
  });
  assert.equal(paused.medications[0].enabled, false);
  assert.equal(paused.medications[0].name, "Medicine");
  assert.equal(paused.water.enabled, false);
  assert.equal(notificationPlan(paused).length, 0);
});

test("schedule replacement removes stale alarms and restores the old plan if a write fails", async () => {
  const old = notificationPlan({ ...defaultSettings, review: true });
  const next = notificationPlan({
    ...defaultSettings,
    water: { ...defaultSettings.water, enabled: true },
  });
  const scheduled = new Map(old.map((p) => [p.id, p]));
  let fail = true;
  const driver = {
    clear: async () => {
      scheduled.clear();
    },
    schedule: async (p: (typeof next)[number]) => {
      if (fail && p.id === next[1].id) {
        fail = false;
        throw new Error("device failure");
      }
      scheduled.set(p.id, p);
    },
  };
  await assert.rejects(
    replaceNotificationPlan(next, old, driver),
    /previous schedule was restored/,
  );
  assert.deepEqual([...scheduled.values()], old);
  await replaceNotificationPlan(next, old, driver);
  assert.deepEqual([...scheduled.values()], next);
  await replaceNotificationPlan([], next, driver);
  assert.equal(scheduled.size, 0);
});

test("pausing and deleting reminders do not request new permissions", () => {
  const med = medicationSchema.parse({
    id: "med",
    name: "Medicine",
    times: ["09:00"],
    enabled: true,
  });
  const before = notificationPlan({
    ...defaultSettings,
    review: true,
    medications: [med],
  });
  const after = notificationPlan({ ...defaultSettings, review: true });
  assert.deepEqual(addedNotifications(after, before), []);
  assert.deepEqual(addedNotifications([], before), []);
  assert.equal(addedNotifications(before, after)[0].kind, "medication");
});

test("medication history requires an explicit action and deduplicates notification responses", async () => {
  const { recordMedication, reminderAction } = await import("../src/lib/care");
  const med = medicationSchema.parse({
    id: "med",
    name: "Medicine",
    times: ["09:00"],
    enabled: true,
  });
  const settings = { ...defaultSettings, medications: [med] };
  assert.equal(
    reminderAction("expo.modules.notifications.actions.DEFAULT"),
    undefined,
  );
  assert.equal(reminderAction("dismiss"), undefined);
  const next = recordMedication(
    settings,
    "med",
    "2026-11-21",
    "09:00",
    "taken",
  );
  assert.equal(next.careHistory.length, 1);
  assert.equal(
    recordMedication(next, "med", "2026-11-21", "09:00", "skipped"),
    next,
  );
  assert.equal(
    recordMedication(settings, "missing", "2026-11-21", "09:00", "taken"),
    settings,
  );
  assert.equal(
    recordMedication(settings, "med", "2026-11-21", "10:00", "taken"),
    settings,
  );
});
test("pausing water removes only today's alerts and snoozing defers imminent alerts", async () => {
  const { careOccurrences } = await import("../src/lib/care");
  const now = new Date(2026, 10, 21, 8, 55);
  const settings = {
    ...defaultSettings,
    water: { ...defaultSettings.water, enabled: true },
  };
  const paused = { ...settings, waterPausedDay: dayKey(now) };
  const plans = notificationPlan(paused, now).filter((p) => p.kind === "water");
  assert.ok(plans.length > 0 && plans.length <= 58);
  assert.ok(plans.every((p) => dayKey(new Date(p.date!)) !== dayKey(now)));
  assert.ok(plans.some((p) => dayKey(new Date(p.date!)) === "2026-11-22"));
  const snoozed = {
    ...settings,
    waterSnoozedUntil: new Date(2026, 10, 21, 9, 5).toISOString(),
  };
  const snooze = notificationPlan(snoozed, now).filter(
    (p) => p.kind === "water",
  );
  assert.ok(
    snooze.every(
      (p) => new Date(p.date!) >= new Date(snoozed.waterSnoozedUntil),
    ),
  );
  assert.equal(careOccurrences(snoozed, now)[0].time, "09:05");
});
test("guided location suggestions stay inside the chosen parent and rename whole branches", async () => {
  const { locationSuggestions, renameLocationPath } =
    await import("../src/lib/locations");
  const places = [
    "Home → Bedroom → Wardrobe",
    "Office → Bedroom → Cabinet",
    "Home → Kitchen → Drawer",
  ];
  assert.deepEqual(
    locationSuggestions("Home → Bedroom → ", places).map((p) => p.label),
    ["Wardrobe"],
  );
  assert.deepEqual(
    locationSuggestions("Home → B", places).map((p) => p.value),
    ["Home → Bedroom → "],
  );
  assert.equal(
    renameLocationPath(places[0], "Home → Bedroom", "Home → Guest room"),
    "Home → Guest room → Wardrobe",
  );
  assert.equal(
    renameLocationPath(
      "Home → Bedroom two",
      "Home → Bedroom",
      "Home → Guest room",
    ),
    "Home → Bedroom two",
  );
});
test("shared links reject executable URLs and widgets exclude completed and future tasks", async () => {
  const { proposedLink } = await import("../src/lib/share-link");
  const { todayWidgetData } = await import("../src/lib/widget-data");
  assert.equal(proposedLink("javascript:alert(1)"), null);
  assert.equal(proposedLink("https://user:password@example.com"), null);
  assert.deepEqual(proposedLink("A useful chair\nhttps://example.com/chair"), {
    title: "A useful chair",
    url: "https://example.com/chair",
  });
  const data = todayWidgetData(
    [
      makeEntry("task", { title: "Done", done: true }),
      makeEntry("task", { title: "Later", due: "2026-11-22" }),
      makeEntry("task", { title: "Now", due: "2026-11-21" }),
    ],
    new Date(2026, 10, 21, 12),
  );
  assert.equal(data.remaining, 1);
  assert.equal(data.tasks[0].title, "Now");
});

test("pausing a weekly water day retains the next week's chosen day", () => {
  const now = new Date(2026, 10, 22, 8, 0);
  const plan = notificationPlan(
    {
      ...defaultSettings,
      water: { ...defaultSettings.water, enabled: true, days: [1] },
      waterPausedDay: dayKey(now),
    },
    now,
  );
  const water = plan.filter((p) => p.kind === "water");
  assert.ok(water.length > 0);
  assert.ok(water.every((p) => dayKey(new Date(p.date!)) === "2026-11-29"));
});
