import {
  reminderSpecs,
  dayKey,
  addDays,
  Settings,
  settingsSchema,
  WaterReminder,
} from "./model";

export type ReminderDestination = "checkin" | "review" | "medication" | "water";
export type NotificationPlan = {
  id: string;
  kind: ReminderDestination;
  title: string;
  body: string;
  hour: number;
  minute: number;
  weekday?: number;
  sound: boolean;
  medicationId?: string;
  date?: string;
  scheduledTime?: string;
};
export function waterTimes(water: WaterReminder) {
  const minutes = (time: string) => {
    const [h, m] = time.split(":").map(Number);
    return h * 60 + m;
  };
  if (
    !Number.isFinite(water.interval) ||
    water.interval < 30 ||
    water.start >= water.end
  )
    return [];
  const result: string[] = [];
  for (
    let minute = minutes(water.start);
    minute <= minutes(water.end);
    minute += water.interval
  ) {
    result.push(
      `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`,
    );
  }
  return result;
}
export function notificationPlan(
  input: Settings,
  now = new Date(),
): NotificationPlan[] {
  const settings = settingsSchema.parse(input);
  const result: NotificationPlan[] = [];
  const add = (
    base: Omit<NotificationPlan, "hour" | "minute" | "weekday">,
    time: string,
    days: number[],
  ) => {
    const [hour, minute] = time.split(":").map(Number);
    if (days.length === 7)
      result.push({ ...base, id: `${base.id}-daily`, hour, minute });
    else
      for (const weekday of days)
        result.push({
          ...base,
          id: `${base.id}-${weekday}`,
          hour,
          minute,
          weekday,
        });
  };
  // Keep the existing daily-review schedule generation as the source of its times.
  for (const spec of reminderSpecs(settings).filter(
    (s) => s.weekday === settings.days[0],
  )) {
    add(
      {
        id: `little-place-${spec.kind}`,
        kind: spec.kind,
        title:
          spec.kind === "checkin" ? "Your tasks for today" : "Review your day",
        body:
          spec.kind === "checkin"
            ? "Review your tasks and choose today’s priorities."
            : "See what’s done and plan what’s next.",
        sound: false,
      },
      `${String(spec.hour).padStart(2, "0")}:${String(spec.minute).padStart(2, "0")}`,
      settings.days,
    );
  }
  for (const med of settings.medications.filter((m) => m.enabled)) {
    for (const time of med.times)
      add(
        {
          id: `little-place-med-${med.id}-${time.replace(":", "")}`,
          kind: "medication",
          medicationId: med.id,
          scheduledTime: time,
          title: med.name,
          body: med.medicines || "It’s time for your medication reminder.",
          sound: true,
        },
        time,
        med.days,
      );
  }
  if (settings.water.enabled) {
    // Whole days only: pause affects today's date triggers, never tomorrow's.
    // Reserve two slots for a snooze and test notification; refresh on foreground.
    let fullDays = 0;
    for (let offset = 0; offset <= 7; offset++) {
      const day = addDays(dayKey(now), offset);
      if (
        day === settings.waterPausedDay ||
        !settings.water.days.includes(new Date(`${day}T12:00:00`).getDay() + 1)
      )
        continue;
      const plans = waterTimes(settings.water)
        .map((time) => ({
          id: `little-place-water-${day}-${time.replace(":", "")}`,
          kind: "water" as const,
          title: "Time for some water",
          body: "Your water reminder.",
          sound: true,
          hour: Number(time.slice(0, 2)),
          minute: Number(time.slice(3)),
          date: new Date(`${day}T${time}:00`).toISOString(),
        }))
        .filter(
          (p) =>
            new Date(p.date) > now &&
            (!settings.waterSnoozedUntil ||
              new Date(p.date) > new Date(settings.waterSnoozedUntil)),
        );
      if (result.length + plans.length > 58) {
        if (fullDays < 1)
          throw new Error(
            "Too many reminder times. Choose a longer water interval or fewer medication times to leave room for tomorrow’s reminders.",
          );
        break;
      }
      result.push(...plans);
      if (offset > 0) fullDays++;
    }
    const snooze = new Date(settings.waterSnoozedUntil);
    if (snooze > now && dayKey(snooze) !== settings.waterPausedDay)
      result.push({
        id: "little-place-water-snooze",
        kind: "water",
        title: "Time for some water",
        body: "Your snoozed reminder.",
        sound: true,
        hour: snooze.getHours(),
        minute: snooze.getMinutes(),
        date: snooze.toISOString(),
      });
  }
  if (result.length > 60)
    throw new Error(
      "Too many reminder times. Use fewer days or times, or a longer water interval, then save again.",
    );
  return result;
}
export const pausedReminders = (settings: Settings): Settings => ({
  ...settings,
  checkin: "off",
  review: false,
  lastCheckin: "",
  waterPausedDay: "",
  waterSnoozedUntil: "",
  waterScheduledThrough: "",
  medications: settings.medications.map((m) => ({ ...m, enabled: false })),
  water: { ...settings.water, enabled: false },
});

export function addedNotifications(
  next: NotificationPlan[],
  previous: NotificationPlan[],
) {
  const existing = new Map(
    previous.map((plan) => [plan.id, JSON.stringify(plan)]),
  );
  return next.filter((plan) => existing.get(plan.id) !== JSON.stringify(plan));
}

export async function replaceNotificationPlan(
  next: NotificationPlan[],
  previous: NotificationPlan[],
  driver: {
    clear: () => Promise<void>;
    schedule: (plan: NotificationPlan) => Promise<void>;
  },
) {
  try {
    await driver.clear();
    for (const plan of next) await driver.schedule(plan);
  } catch {
    try {
      await driver.clear();
      for (const plan of previous) await driver.schedule(plan);
    } catch {
      throw new Error(
        "Notification setup failed and the previous schedule could not be restored. Check phone permissions and save your reminders again.",
      );
    }
    throw new Error(
      "Couldn’t save notifications. Your previous schedule was restored. Try again.",
    );
  }
}

export function waterCoverage(settings: Settings, now = new Date()) {
  const dates = notificationPlan(settings, now)
    .filter(
      (p) =>
        p.kind === "water" && p.date && p.id !== "little-place-water-snooze",
    )
    .map((p) => dayKey(new Date(p.date!)))
    .sort();
  return dates.at(-1) || "";
}
