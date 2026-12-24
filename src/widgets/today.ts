// Web has no native widget runtime. Metro resolves the native layouts on phones.
import type { TodayWidgetData } from "../lib/widget-data";
const widget = {
  updateSnapshot: (_data: TodayWidgetData) => {},
  updateTimeline: (_entries: { date: Date; props: TodayWidgetData }[]) => {},
};
export default widget;
