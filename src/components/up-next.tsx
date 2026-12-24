import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { careOccurrences } from "../lib/care";
import { dayKey, dateLabel } from "../lib/model";
import { useStore } from "../lib/store";
import { colors as c, fonts as f } from "../theme";
import { Button, Txt, s } from "./ui";
import { useTimeLabel } from "./time-field";
import { Bell, ChevronRight, Pill, Droplets } from "./icons";
import { useUI } from "./shell";
export function UpNext({ careOnly = false }: { careOnly?: boolean }) {
  const store = useStore();
  const ui = useUI();
  const format = useTimeLabel();
  const [now, setNow] = useState(() => new Date());
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);
  const occurrences = careOccurrences(store.data.settings, now).filter(
    (item) => !careOnly || item.day === dayKey(now),
  );
  const next = [
    ...occurrences
      .filter((item) => item.kind === "medication")
      .slice(0, careOnly ? 8 : 2),
    ...occurrences.filter((item) => item.kind === "water").slice(0, 1),
  ].sort((a, b) => a.at.getTime() - b.at.getTime());
  const waterAction = (action: "snooze" | "pause" | "resume") => {
    if (busy) return;
    setBusy(true);
    void store
      .waterAction(action)
      .then(() =>
        ui.notify(
          action === "pause"
            ? "Water reminders paused for today."
            : action === "resume"
              ? "Water reminders resumed."
              : "Water reminder snoozed for 10 minutes.",
        ),
      )
      .catch((e) => ui.notify(e.message))
      .finally(() => setBusy(false));
  };
  const waterPaused =
    store.data.settings.water.enabled &&
    store.data.settings.waterPausedDay === dayKey(now);
  if (!careOnly && !next.length && !waterPaused)
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Medication & water"
        onPress={() => router.push("/health-reminders")}
        style={({ pressed }) => [
          s.card,
          s.row,
          { padding: 16, gap: 12, backgroundColor: pressed ? c.inset : c.card },
        ]}
      >
        <Bell size={18} color={c.green} />
        <View style={{ flex: 1, gap: 3 }}>
          <Txt style={{ fontFamily: f.medium, fontSize: 13 }}>
            Medication & water
          </Txt>
          <Txt style={{ fontSize: 12, color: c.muted }}>Set reminders</Txt>
        </View>
        <ChevronRight size={16} color={c.muted} />
      </Pressable>
    );
  return (
    <View testID="up-next" style={[s.card, { padding: 16, gap: 8 }]}>
      <View
        style={[s.row, { flexWrap: "wrap", justifyContent: "space-between" }]}
      >
        <Txt
          accessibilityRole="header"
          style={{ fontFamily: f.medium, fontSize: 16, flexShrink: 1 }}
        >
          {careOnly ? "Today’s reminders" : "Reminders"}
        </Txt>
        <Button
          label="History"
          accessibilityLabel="Reminder history"
          small
          variant="ghost"
          onPress={() => router.push("/care-history")}
        />
      </View>
      {!next.length && (
        <Txt style={{ color: c.muted, fontSize: 13 }}>
          {careOnly &&
          !store.data.settings.medications.length &&
          !store.data.settings.water.enabled
            ? "Add a reminder above to see its next time here."
            : "Nothing coming up. You’re up to date."}
        </Txt>
      )}
      {next.map((item) => (
        <View
          key={item.key}
          style={{
            gap: 6,
            paddingVertical: 8,
            borderTopWidth: 1,
            borderColor: c.line,
          }}
        >
          <View
            style={[
              s.row,
              { flexWrap: "wrap", justifyContent: "space-between" },
            ]}
          >
            <View style={[s.row, { flex: 1, minWidth: 90, gap: 8 }]}>
              <View
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 9,
                  backgroundColor: c.sage,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {item.kind === "water" ? (
                  <Droplets size={16} color={c.green} />
                ) : (
                  <Pill size={16} color={c.green} />
                )}
              </View>
              <Txt style={{ flex: 1, fontFamily: f.medium, fontSize: 14 }}>
                {item.name}
              </Txt>
            </View>
            <Txt style={{ fontSize: 12, color: c.green }}>
              {item.day !== dayKey(now) ? `${dateLabel(item.day)} · ` : ""}
              {format(item.time)}
              {item.kind === "medication" && item.at < now
                ? " · Not recorded"
                : ""}
            </Txt>
          </View>
          {item.kind === "medication" && item.at <= now && (
            <View style={s.wrap}>
              <Button
                label="Taken"
                small
                onPress={() => {
                  store.recordCare(
                    item.medicationId!,
                    item.day,
                    item.time,
                    "taken",
                  );
                  ui.notify("Recorded as taken.");
                }}
              />
              <Button
                label="Skip"
                small
                variant="ghost"
                onPress={() => {
                  store.recordCare(
                    item.medicationId!,
                    item.day,
                    item.time,
                    "skipped",
                  );
                  ui.notify("Recorded as skipped.");
                }}
              />
            </View>
          )}
          {item.kind === "water" && item.day === dayKey(now) && (
            <View style={s.wrap}>
              <Button
                label="Snooze 10 min"
                small
                variant="secondary"
                disabled={busy}
                onPress={() => waterAction("snooze")}
              />
              <Button
                label="Pause today"
                accessibilityLabel="Pause for today"
                small
                variant="ghost"
                disabled={busy}
                onPress={() => waterAction("pause")}
              />
            </View>
          )}
        </View>
      ))}
      {store.data.settings.water.enabled &&
        store.data.settings.waterPausedDay === dayKey(now) && (
          <View style={{ gap: 4 }}>
            <Txt style={{ fontSize: 13, color: c.muted }}>
              Water reminders are paused for today.
            </Txt>
            <Button
              label="Resume water today"
              small
              variant="ghost"
              disabled={busy}
              onPress={() => waterAction("resume")}
            />
          </View>
        )}
      {!careOnly && (
        <View style={{ alignSelf: "flex-start" }}>
          <Button
            label="Medication & water"
            small
            variant="ghost"
            onPress={() => router.push("/health-reminders")}
          />
        </View>
      )}
    </View>
  );
}
