import { useState } from "react";
import { Platform, View } from "react-native";
import { router } from "expo-router";
import { Button, Field, Tag, Txt, s } from "./ui";
import { TimeField } from "./time-field";
import { DateField } from "./date-field";
import { colors as c, fonts as f } from "../theme";
import {
  Proposal,
  destinations,
  validateProposal,
  proposalEntry,
} from "../lib/ai/proposals";
import { makeEntry, medicationSchema } from "../lib/model";
import { useStore } from "../lib/store";
export function AIProposal({
  proposal,
  onSaved,
  saved,
  id,
  saving,
  onSaving,
}: {
  id: string;
  saving: boolean;
  onSaving: (value: boolean) => void;
  proposal: Proposal;
  saved?: string;
  onSaved: (title: string) => void;
}) {
  const store = useStore();
  const [value, setValue] = useState(proposal);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const patch = (next: Partial<Proposal>) =>
    setValue((v) => ({ ...v, ...next }));
  const hasAlert =
    value.kind === "medication" || value.kind === "water" || !!value.time;
  const days =
    value.days.length === 7
      ? "Every day"
      : value.days
          .map((d) => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d - 1])
          .join(" · ");
  const save = async () => {
    if (busy || saving || saved) return;
    setBusy(true);
    onSaving(true);
    setError("");
    try {
      const p = validateProposal(value);
      if (p.kind === "medication") {
        if (store.data.settings.medications.length >= 20)
          throw new Error("You can keep up to 20 medication reminders.");
        const med = medicationSchema.parse({
          id,
          name: p.title,
          medicines: [p.medicines, p.note].filter(Boolean).join("\n"),
          times: p.times,
          days: p.days,
          enabled: true,
        });
        await store.saveReminders((previous) => {
          const others = previous.medications.filter((m) => m.id !== id);
          if (others.length >= 20)
            throw new Error("You can keep up to 20 medication reminders.");
          return { medications: [...others, med] };
        });
      } else if (p.kind === "water") {
        await store.saveReminders({
          water: {
            enabled: true,
            start: p.waterStart,
            end: p.waterEnd,
            interval: p.waterInterval,
            days: p.days,
          },
          waterPausedDay: "",
          waterSnoozedUntil: "",
        });
      } else {
        const entry = makeEntry(p.kind, { ...proposalEntry(p), id });
        if (entry.reminderTime) await store.saveTimedEntry(entry);
        else store.saveEntry(entry);
      }
      onSaved(p.title);
      setEditing(false);
    } catch (e) {
      setError(
        e instanceof Error && e.name !== "ZodError"
          ? e.message
          : "Check the dates, times, and required details before saving.",
      );
    } finally {
      setBusy(false);
      onSaving(false);
    }
  };
  return (
    <View
      testID="ai-proposal"
      style={[s.card, { gap: 10, borderColor: saved ? c.sageMid : c.line }]}
    >
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <Tag label={destinations[value.kind]} tone="yellow" />
        {!!saved && <Txt style={{ color: c.green, fontSize: 12 }}>Saved</Txt>}
      </View>
      <Txt style={{ fontFamily: f.medium, fontSize: 16 }}>{value.title}</Txt>
      {!!value.note && (
        <Txt style={{ fontSize: 13, color: c.muted }}>{value.note}</Txt>
      )}
      {!!value.location && <Txt style={{ fontSize: 13 }}>{value.location}</Txt>}
      {!!value.due && (
        <Txt style={{ fontSize: 13 }}>
          {value.due}
          {value.time ? ` · ${value.time} reminder` : ""}
        </Txt>
      )}
      {value.repeat !== "none" && (
        <Txt style={{ fontSize: 12, color: c.muted }}>
          Repeats {value.repeat} after completion
        </Txt>
      )}
      {value.kind === "medication" && (
        <View style={{ gap: 4 }}>
          <Txt>
            {value.times.join(" · ")} · {days}
          </Txt>
          {!!value.medicines && <Txt>{value.medicines}</Txt>}
        </View>
      )}
      {value.kind === "water" && (
        <View style={{ gap: 4 }}>
          <Txt>
            {value.waterStart}–{value.waterEnd} · every {value.waterInterval}{" "}
            min
          </Txt>
          <Txt style={{ fontSize: 12 }}>
            {days} · Replaces your water schedule
          </Txt>
        </View>
      )}
      {!!value.price && <Txt>{value.price}</Txt>}
      {!!value.url && <Txt style={{ fontSize: 12 }}>{value.url}</Txt>}
      {hasAlert && (
        <Txt style={{ fontSize: 11, color: c.muted }}>
          {Platform.OS === "web"
            ? "Alerts work in the installed phone app."
            : "Times use this phone’s local time."}
        </Txt>
      )}
      {editing && (
        <View
          style={{
            gap: 12,
            borderTopWidth: 1,
            borderColor: c.line,
            paddingTop: 12,
          }}
        >
          <Field
            label="Entry title"
            value={value.title}
            maxLength={120}
            onChangeText={(title) => patch({ title })}
          />
          <Field
            label="Entry notes"
            value={value.note}
            multiline
            onChangeText={(note) => patch({ note })}
          />
          {value.kind === "thing" && (
            <Field
              label="Item location"
              value={value.location}
              onChangeText={(location) => patch({ location })}
            />
          )}
          {!["medication", "water"].includes(value.kind) && (
            <DateField
              today={store.today}
              value={value.due}
              onChange={(due) => patch({ due })}
            />
          )}
          {value.kind === "task" && (
            <View style={{ gap: 8 }}>
              <TimeField
                label="Reminder time"
                value={value.time || "09:00"}
                onChange={(time) => patch({ time })}
              />
              <Button
                label={
                  value.time ? "Remove reminder" : "Use this reminder time"
                }
                small
                variant="ghost"
                onPress={() => patch({ time: value.time ? "" : "09:00" })}
              />
            </View>
          )}
          {value.kind === "medication" && (
            <>
              <Field
                label="Medicines"
                value={value.medicines}
                onChangeText={(medicines) => patch({ medicines })}
              />
              {value.times.map((time, i) => (
                <TimeField
                  key={i}
                  label={`Medicine time ${i + 1}`}
                  value={time}
                  onChange={(next) =>
                    patch({
                      times: value.times.map((t, index) =>
                        index === i ? next : t,
                      ),
                    })
                  }
                />
              ))}
            </>
          )}
          {value.kind === "water" && (
            <>
              <TimeField
                label="Water start"
                value={value.waterStart || "09:00"}
                onChange={(waterStart) => patch({ waterStart })}
              />
              <TimeField
                label="Water end"
                value={value.waterEnd || "21:00"}
                onChange={(waterEnd) => patch({ waterEnd })}
              />
            </>
          )}
          <Txt style={{ fontSize: 11, color: c.muted }}>
            To change the section or repeat schedule, describe the change in
            chat.
          </Txt>
        </View>
      )}
      {!!error && (
        <Txt
          accessibilityRole="alert"
          style={{ color: c.danger, fontSize: 12 }}
        >
          {error}
        </Txt>
      )}
      {!saved ? (
        <View style={s.wrap}>
          <Button
            label={busy ? "Saving…" : "Save entry"}
            disabled={busy || saving}
            small
            onPress={() => void save()}
          />
          <Button
            label={editing ? "Hide details" : "Edit details"}
            small
            variant="ghost"
            disabled={busy || saving}
            onPress={() => setEditing(!editing)}
          />
        </View>
      ) : (
        <Button
          label="Open saved entry"
          small
          variant="ghost"
          onPress={() =>
            value.kind === "medication" || value.kind === "water"
              ? router.push("/health-reminders")
              : router.push({ pathname: "/editor", params: { id } })
          }
        />
      )}
    </View>
  );
}
