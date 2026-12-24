import { dayKey, Entry } from "./model";
export type TodayWidgetData = {
  date: string;
  label: string;
  tasks: { id: string; title: string }[];
  remaining: number;
};
export function todayWidgetData(
  entries: Entry[],
  date = new Date(),
): TodayWidgetData {
  const day = dayKey(date);
  const tasks = entries
    .filter((e) => e.kind === "task" && !e.done && (!e.due || e.due <= day))
    .sort((a, b) => Number(b.priority) - Number(a.priority));
  return {
    date: day,
    label: date.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    }),
    tasks: tasks.slice(0, 3).map((e) => ({ id: e.id, title: e.title })),
    remaining: tasks.length,
  };
}
