import { Column, Text, Button } from "@expo/ui/jetpack-compose";
import {
  background,
  paddingAll,
  fillMaxSize,
} from "@expo/ui/jetpack-compose/modifiers";
import { createWidget, WidgetEnvironment } from "expo-widgets";
import type { TodayWidgetData } from "../lib/widget-data";
const layout = (props: TodayWidgetData, environment: WidgetEnvironment) => {
  "widget";
  const dark = environment.colorScheme === "dark";
  const ink = dark ? "#F4F1E9" : "#343C32";
  return (
    <Column
      modifiers={[
        fillMaxSize(),
        background(dark ? "#26312B" : "#FFF9EE"),
        paddingAll(12),
      ]}
    >
      <Text color={ink} style={{ fontSize: 16, fontWeight: "600" }}>
        {props.label} · {props.remaining} to do
      </Text>
      {props.tasks.map((task) => (
        <Text key={task.id} color={ink} style={{ fontSize: 14 }} maxLines={1}>
          {task.title}
        </Text>
      ))}
      {!props.tasks.length && <Text color={ink}>No tasks waiting.</Text>}
      <Button
        {...{ target: "quick-add" }}
        colors={{ containerColor: "#F2CA57", contentColor: "#3D3A26" }}
      >
        <Text>＋ Add task</Text>
      </Button>
      <Button
        {...{ target: "open-today" }}
        colors={{
          containerColor: dark ? "#26312B" : "#FFF9EE",
          contentColor: ink,
        }}
      >
        <Text>Open tasks</Text>
      </Button>
    </Column>
  );
};
export default createWidget<TodayWidgetData>("TodayWidget", layout, {
  date: "",
  label: "Today",
  tasks: [],
  remaining: 0,
});
