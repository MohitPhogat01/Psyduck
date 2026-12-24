import { dayKey, addDays, Settings, CareRecord } from "./model";
import { waterTimes } from "./notification-plan";
export const occurrenceKey = (id: string, day: string, time: string) =>
  `${id}|${day}|${time}`;
export function recordMedication(
  settings: Settings,
  medicationId: string,
  day: string,
  time: string,
  status: CareRecord["status"],
  now = new Date(),
): Settings {
  const med = settings.medications.find((m) => m.id === medicationId);
  const key = occurrenceKey(medicationId, day, time);
  if (
    !med ||
    !med.times.includes(time) ||
    settings.careHistory.some((r) => r.key === key)
  )
    return settings;
  return {
    ...settings,
    careHistory: [
      {
        key,
        medicationId,
        name: med.name,
        day,
        time,
        status,
        recordedAt: now.toISOString(),
      },
      ...settings.careHistory,
    ].slice(0, 1000),
  };
}
export function reminderAction(action: string) {
  return (
    {
      "med-taken": "taken",
      "med-skip": "skipped",
      "water-snooze": "snooze",
      "water-pause": "pause",
    } as const
  )[action as "med-taken" | "med-skip" | "water-snooze" | "water-pause"];
}
export type CareOccurrence = {
  key: string;
  kind: "medication" | "water";
  name: string;
  day: string;
  time: string;
  at: Date;
  medicationId?: string;
};
export function careOccurrences(
  settings: Settings,
  now = new Date(),
  days = 8,
): CareOccurrence[] {
  const results: CareOccurrence[] = [];
  const recorded = new Set(settings.careHistory.map((r) => r.key));
  for (let offset = 0; offset < days; offset++) {
    const day = addDays(dayKey(now), offset);
    const weekday = new Date(`${day}T12:00:00`).getDay() + 1;
    for (const med of settings.medications.filter(
      (m) => m.enabled && m.days.includes(weekday),
    )) {
      for (const time of med.times) {
        const key = occurrenceKey(med.id, day, time);
        if (!recorded.has(key))
          results.push({
            key,
            kind: "medication",
            name: med.name,
            day,
            time,
            at: new Date(`${day}T${time}:00`),
            medicationId: med.id,
          });
      }
    }
    if (
      settings.water.enabled &&
      settings.water.days.includes(weekday) &&
      settings.waterPausedDay !== day
    ) {
      for (const time of waterTimes(settings.water)) {
        const at = new Date(`${day}T${time}:00`);
        if (
          at >= now &&
          (!settings.waterSnoozedUntil ||
            at > new Date(settings.waterSnoozedUntil))
        )
          results.push({
            key: `water|${day}|${time}`,
            kind: "water",
            name: "Water",
            day,
            time,
            at,
          });
      }
    }
  }
  const snooze = new Date(settings.waterSnoozedUntil);
  if (
    settings.water.enabled &&
    snooze > now &&
    settings.waterPausedDay !== dayKey(snooze)
  )
    results.push({
      key: "water-snooze",
      kind: "water",
      name: "Water · snoozed",
      day: dayKey(snooze),
      time: `${String(snooze.getHours()).padStart(2, "0")}:${String(snooze.getMinutes()).padStart(2, "0")}`,
      at: snooze,
    });
  return results.sort((a, b) => a.at.getTime() - b.at.getTime());
}
