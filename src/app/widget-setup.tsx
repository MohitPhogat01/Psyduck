import { Platform, View } from "react-native";
import { router } from "expo-router";
import { Workflow } from "../components/workflows";
import { Heading, Txt, s } from "../components/ui";
import { todayWidgetData } from "../lib/widget-data";
import { useStore } from "../lib/store";
export default function WidgetSetup() {
  const { data } = useStore();
  const preview = todayWidgetData(data.entries);
  return (
    <Workflow
      title="Home-screen widget"
      back={() =>
        router.canGoBack() ? router.back() : router.replace("/settings")
      }
    >
      <Heading size={26}>Your tasks, a little closer.</Heading>
      <View style={[s.card, { padding: 20, gap: 12 }]}>
        <Txt>
          {preview.label} · {preview.remaining} to do
        </Txt>
        {preview.tasks.map((task) => (
          <Txt key={task.id}>{task.title}</Txt>
        ))}
        <Txt>＋ Add task</Txt>
      </View>
      <Txt>
        Touch and hold your phone’s home screen, choose Widgets, then add
        Psyduck.
      </Txt>
      <Txt>
        Add task opens straight into a new task. Your widget refreshes when you
        use the app. The date shows which day its task list represents.
      </Txt>
      {Platform.OS === "web" && (
        <Txt>
          This is a preview. Adding a widget requires the installed Android or
          iPhone app.
        </Txt>
      )}
    </Workflow>
  );
}
