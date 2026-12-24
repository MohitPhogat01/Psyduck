import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { Workflow } from "../components/workflows";
import { useStore } from "../lib/store";
import { useTimeLabel } from "../components/time-field";
import { Button, Txt, Heading, s } from "../components/ui";
import { colors as c } from "../theme";
export default function CareHistory() {
  const { data } = useStore();
  const format = useTimeLabel();
  const [limit, setLimit] = useState(30);
  return (
    <Workflow
      title="Reminder history"
      back={() =>
        router.canGoBack() ? router.back() : router.replace("/health-reminders")
      }
    >
      <Heading size={26}>Medication history</Heading>
      <Txt style={{ color: c.muted }}>
        Only your taps on Taken or Skip are recorded. Dismissing a notification
        changes nothing.
      </Txt>
      {!data.settings.careHistory.length && <Txt>No entries yet.</Txt>}
      {data.settings.careHistory.slice(0, limit).map((record) => (
        <View key={record.key} style={[s.card, { padding: 16, gap: 6 }]}>
          <Txt>{record.name}</Txt>
          <Txt style={{ fontSize: 13, color: c.muted }}>
            {record.day} · {format(record.time)}
          </Txt>
          <Txt style={{ color: c.green }}>
            {record.status === "taken" ? "Taken" : "Skipped"}
          </Txt>
          <Txt style={{ fontSize: 12, color: c.muted }}>
            Recorded {new Date(record.recordedAt).toLocaleString()}
          </Txt>
        </View>
      ))}
      {limit < data.settings.careHistory.length && (
        <Button
          label="Show more"
          variant="ghost"
          onPress={() => setLimit(limit + 30)}
        />
      )}
    </Workflow>
  );
}
