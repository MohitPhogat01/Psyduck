import { Platform } from "react-native";
import { addDays, dayKey, Entry } from "./model";
import { todayWidgetData } from "./widget-data";
export async function syncTodayWidget(entries: Entry[]) {
  if (Platform.OS === "web") return;
  const widget = (await import("../widgets/today")).default;
  const now = new Date();
  if (Platform.OS === "ios")
    widget.updateTimeline(
      Array.from({ length: 8 }, (_, offset) => {
        const date = offset
          ? new Date(`${addDays(dayKey(now), offset)}T00:00:00`)
          : now;
        return { date, props: todayWidgetData(entries, date) };
      }),
    );
  else widget.updateSnapshot(todayWidgetData(entries, now));
}
