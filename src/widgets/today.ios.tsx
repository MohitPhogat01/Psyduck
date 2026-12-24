import { Link, Text, VStack } from "@expo/ui/swift-ui";
import {
  containerBackground,
  font,
  foregroundStyle,
  padding,
  widgetURL,
} from "@expo/ui/swift-ui/modifiers";
import { createWidget, WidgetEnvironment } from "expo-widgets";
import type { TodayWidgetData } from "../lib/widget-data";
const layout = (props: TodayWidgetData, environment: WidgetEnvironment) => {
  "widget";
  const dark = environment.colorScheme === "dark";
  const ink = dark ? "#F4F1E9" : "#343C32";
  return (
    <VStack
      alignment="leading"
      spacing={8}
      modifiers={[
        containerBackground(dark ? "#26312B" : "#FFF9EE", "widget"),
        padding({ all: 12 }),
        widgetURL("littleplace:///"),
      ]}
    >
      <Text
        modifiers={[
          font({ size: 15, weight: "semibold" }),
          foregroundStyle(ink),
        ]}
      >
        {props.label} · {props.remaining} to do
      </Text>
      {props.tasks
        .slice(0, environment.widgetFamily === "systemSmall" ? 1 : 3)
        .map((task) => (
          <Link
            key={task.id}
            destination={`littleplace://editor?id=${encodeURIComponent(task.id)}`}
          >
            <Text modifiers={[font({ size: 14 }), foregroundStyle(ink)]}>
              {task.title}
            </Text>
          </Link>
        ))}
      {!props.tasks.length && (
        <Text modifiers={[foregroundStyle(ink)]}>No tasks waiting.</Text>
      )}
      <Link
        label="＋ Add task"
        destination="littleplace://editor?kind=task"
        modifiers={[
          font({ size: 15, weight: "semibold" }),
          foregroundStyle(dark ? "#F2CA57" : "#705819"),
          padding({ vertical: 8 }),
        ]}
      />
    </VStack>
  );
};
export default createWidget<TodayWidgetData>("TodayWidget", layout, {
  date: "",
  label: "Today",
  tasks: [],
  remaining: 0,
});
