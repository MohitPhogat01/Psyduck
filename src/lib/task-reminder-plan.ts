import { Entry } from "./model";
export const TASK_REMINDER_PREFIX = "psyduck-task-";
export function taskReminderPlan(entries: Entry[], now = new Date()) {
  return entries
    .filter((e) => e.kind === "task" && !e.done && e.due && e.reminderTime)
    .map((e) => ({
      id: TASK_REMINDER_PREFIX + e.id,
      entryId: e.id,
      title: e.title,
      date: new Date(`${e.due}T${e.reminderTime}:00`),
    }))
    .filter((p) => Number.isFinite(p.date.getTime()) && p.date > now)
    .sort((a, b) => a.date.getTime() - b.date.getTime());
}
