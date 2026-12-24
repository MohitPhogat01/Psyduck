import { z } from "zod";

export function dayKey(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function addDays(value: string, days: number): string {
  const [y, m, d] = value.split("-").map(Number);
  return dayKey(new Date(y, m - 1, d + days, 12));
}
export const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const [y, m, d] = value.split("-").map(Number);
    return dayKey(new Date(y, m - 1, d, 12)) === value;
  }, "Use a real date in YYYY-MM-DD format.");
export const timeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a time like 09:00 or 21:30.");
export const entrySchema = z.object({
  id: z.string().min(1).max(150),
  kind: z.enum(["task", "thing", "note", "wish", "goal"]),
  title: z.string().trim().min(1).max(160),
  note: z.string().max(10000).default(""),
  location: z.string().max(300).default(""),
  category: z.string().max(80).default("Personal"),
  due: z.union([dateSchema, z.literal("")]).default(""),
  reminderTime: z.union([timeSchema, z.literal("")]).default(""),
  done: z.boolean().default(false),
  repeat: z.enum(["none", "daily", "weekly"]).default("none"),
  priority: z.boolean().default(false),
  pinned: z.boolean().default(false),
  price: z.string().trim().max(50).default(""),
  bought: z.boolean().default(false),
  subtasks: z
    .array(
      z.object({
        id: z.string().min(1).max(150),
        title: z.string().trim().min(1).max(160),
        done: z.boolean().default(false),
      }),
    )
    .max(100)
    .refine(
      (items) => new Set(items.map((s) => s.id)).size === items.length,
      "Duplicate subtask IDs.",
    )
    .default([]),
  url: z.string().max(2000).default(""),
  progress: z.number().int().min(0).max(100).default(0),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  sample: z.boolean().default(false),
  seriesId: z.string().optional(),
  nextOccurrenceId: z.string().optional(),
});
export type Entry = z.infer<typeof entrySchema>;
export type Kind = Entry["kind"];
export const weekdaysSchema = z
  .array(z.number().int().min(1).max(7))
  .min(1)
  .max(7)
  .refine(
    (days) => new Set(days).size === days.length,
    "Choose each day only once.",
  )
  .default([1, 2, 3, 4, 5, 6, 7]);
export const medicationSchema = z.object({
  id: z.string().min(1).max(150),
  name: z.string().trim().min(1).max(120),
  medicines: z.string().trim().max(500).default(""),
  times: z
    .array(timeSchema)
    .min(1)
    .max(8)
    .refine(
      (times) => new Set(times).size === times.length,
      "Use different times.",
    ),
  days: weekdaysSchema,
  enabled: z.boolean().default(false),
});
export type MedicationReminder = z.infer<typeof medicationSchema>;
export const waterSchema = z
  .object({
    enabled: z.boolean().default(false),
    start: timeSchema.default("09:00"),
    end: timeSchema.default("21:00"),
    interval: z.number().int().min(30).max(240).default(120),
    days: weekdaysSchema,
  })
  .refine(
    (water) => water.start < water.end,
    "End time must be after start time on the same day.",
  );
export type WaterReminder = z.infer<typeof waterSchema>;
export const careHistorySchema = z.object({
  key: z.string(),
  medicationId: z.string(),
  name: z.string(),
  day: dateSchema,
  time: timeSchema,
  status: z.enum(["taken", "skipped"]),
  recordedAt: z.iso.datetime(),
});
export type CareRecord = z.infer<typeof careHistorySchema>;
export const settingsSchema = z.object({
  waterPausedDay: z.string().default(""),
  waterSnoozedUntil: z.string().default(""),
  waterScheduledThrough: z.string().default(""),
  careHistory: z.array(careHistorySchema).max(1000).default([]),
  name: z.string().max(40).default(""),
  checkin: z.enum(["off", "open", "scheduled"]).default("off"),
  checkinTime: timeSchema.default("09:00"),
  review: z.boolean().default(false),
  reviewTime: timeSchema.default("21:00"),
  days: z
    .array(z.number().int().min(1).max(7))
    .min(1)
    .max(7)
    .refine((a) => new Set(a).size === a.length)
    .default([1, 2, 3, 4, 5, 6, 7]),
  lastCheckin: z.string().default(""),
  medications: z
    .array(medicationSchema)
    .max(20)
    .refine(
      (items) => new Set(items.map((m) => m.id)).size === items.length,
      "Duplicate medication IDs.",
    )
    .default([]),
  water: waterSchema.default(() => waterSchema.parse({})),
});
export type Settings = z.infer<typeof settingsSchema>;
export const stateSchema = z
  .object({
    version: z.literal(1),
    entries: z.array(entrySchema).max(20000),
    settings: settingsSchema,
    recentLocations: z
      .array(z.string().trim().min(1).max(300))
      .max(12)
      .default([]),
  })
  .refine(
    (state) =>
      new Set(state.entries.map((e) => e.id)).size === state.entries.length,
    "Duplicate entry IDs.",
  );
export type AppState = z.infer<typeof stateSchema>;
export const defaultSettings = settingsSchema.parse({});
export const newId = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
export function makeEntry(kind: Kind, values: Partial<Entry> = {}): Entry {
  const now = new Date().toISOString();
  return entrySchema.parse({
    id: newId(),
    kind,
    title: "Untitled",
    createdAt: now,
    updatedAt: now,
    ...values,
  });
}
export function seedState(today = dayKey()): AppState {
  return {
    version: 1,
    settings: { ...defaultSettings },
    recentLocations: [],
    entries: [
      makeEntry("task", {
        title: "A little movement, a clearer mind",
        note: "Take a 20-minute walk outside.",
        category: "Wellbeing",
        due: today,
        priority: true,
        sample: true,
      }),
      makeEntry("task", {
        title: "Pick up groceries for dinner",
        note: "Tomatoes, sourdough, and something green.",
        category: "Home",
        due: today,
        sample: true,
      }),
      makeEntry("task", {
        title: "Make time for a chapter",
        category: "Personal",
        due: today,
        sample: true,
      }),
      makeEntry("task", {
        title: "Water the plants",
        category: "Home",
        due: today,
        done: true,
        sample: true,
      }),
      makeEntry("task", {
        title: "Plan a slow weekend together",
        category: "Personal",
        due: addDays(today, 2),
        sample: true,
      }),
      makeEntry("thing", {
        title: "Passport & travel documents",
        location: "Home → Bedroom → Wardrobe → Blue pouch",
        category: "Documents",
        note: "Behind the folder on the top shelf.",
        sample: true,
      }),
      makeEntry("thing", {
        title: "Spare house keys",
        location: "Home → Entryway → Console drawer",
        category: "Essentials",
        note: "Small brass keyring.",
        sample: true,
      }),
      makeEntry("thing", {
        title: "Camera charger",
        location: "Home → Study → Desk → Cable box",
        category: "Electronics",
        note: "Also search: adapter, battery charger.",
        sample: true,
      }),
      makeEntry("note", {
        title: "Little things worth remembering",
        note: "The quiet café on the corner.\nThat book everyone keeps mentioning.\nMore evenings with no plans.",
        category: "Everyday",
        sample: true,
      }),
      makeEntry("wish", {
        title: "A reading corner of my own",
        note: "A comfortable chair, a warm lamp, and a little room to slow down.",
        category: "For our home",
        sample: true,
      }),
      makeEntry("wish", {
        title: "A weekend in the hills",
        note: "Somewhere quiet. Just us and a view.",
        category: "Experiences",
        sample: true,
      }),
      makeEntry("goal", {
        title: "Make more room for reading",
        note: "Read 12 books, one good story at a time.",
        category: "Personal",
        progress: 25,
        sample: true,
      }),
    ],
  };
}
export function matches(entry: Entry, query: string): boolean {
  const haystack = [
    entry.title,
    entry.note,
    entry.location,
    entry.category,
    entry.url,
    entry.kind,
    ...entry.subtasks.map((s) => s.title),
  ]
    .join(" ")
    .toLocaleLowerCase();
  return query
    .trim()
    .toLocaleLowerCase()
    .split(/\s+/)
    .every((word) => haystack.includes(word));
}
export function toggleTask(
  entries: Entry[],
  id: string,
  today = dayKey(),
): Entry[] {
  const task = entries.find((e) => e.id === id);
  if (!task || task.kind !== "task") return entries;
  const updated = {
    ...task,
    done: !task.done,
    updatedAt: new Date().toISOString(),
  };
  let next = entries.map((e) => (e.id === id ? updated : e));
  if (updated.done && task.repeat !== "none" && !task.nextOccurrenceId) {
    const due = addDays(
      task.due && task.due > today ? task.due : today,
      task.repeat === "daily" ? 1 : 7,
    );
    const occurrence = makeEntry("task", {
      ...task,
      id: newId(),
      done: false,
      subtasks: task.subtasks.map((step) => ({ ...step, done: false })),
      due,
      seriesId: task.seriesId || task.id,
      nextOccurrenceId: undefined,
    });
    updated.nextOccurrenceId = occurrence.id;
    next = [...next, occurrence];
  }
  return next;
}
export function reminderSpecs(settings: Settings) {
  return settings.days.flatMap((weekday) => {
    const specs: {
      id: string;
      weekday: number;
      hour: number;
      minute: number;
      kind: "checkin" | "review";
    }[] = [];
    if (settings.checkin === "scheduled") {
      const [hour, minute] = settings.checkinTime.split(":").map(Number);
      specs.push({
        id: `little-place-checkin-${weekday}`,
        weekday,
        hour,
        minute,
        kind: "checkin",
      });
    }
    if (settings.review) {
      const [hour, minute] = settings.reviewTime.split(":").map(Number);
      specs.push({
        id: `little-place-review-${weekday}`,
        weekday,
        hour,
        minute,
        kind: "review",
      });
    }
    return specs;
  });
}
export function dateLabel(date: string, today = dayKey()) {
  if (!date) return "Anytime";
  if (date === today) return "Today";
  if (date === addDays(today, 1)) return "Tomorrow";
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export function nextWeekStart(today: string) {
  const weekday = new Date(`${today}T12:00:00`).getDay();
  return addDays(today, 7 - ((weekday + 6) % 7));
}
export function weeklyUnfinished(entries: Entry[], today: string) {
  const end = addDays(nextWeekStart(today), -1);
  return entries.filter(
    (e) => e.kind === "task" && !e.done && (!e.due || e.due <= end),
  );
}
export function recentPlaces(state: AppState) {
  return [
    ...new Set([
      ...state.recentLocations,
      ...state.entries
        .filter((e) => e.kind === "thing" && e.location)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .map((e) => e.location),
    ]),
  ].slice(0, 12);
}
export function pinnedFirst(a: Entry, b: Entry) {
  return (
    Number(b.pinned) - Number(a.pinned) ||
    Number(b.priority) - Number(a.priority)
  );
}
