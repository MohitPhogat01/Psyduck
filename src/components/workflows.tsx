import React, { useState } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  View,
  useWindowDimensions,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Entry,
  addDays,
  dateLabel,
  nextWeekStart,
  weeklyUnfinished,
} from "../lib/model";
import { useStore } from "../lib/store";
import { colors as c, fonts as f } from "../theme";
import { ArrowLeft, Check, MapPin } from "./icons";
import { Button, Empty, Heading, IconButton, s, Txt } from "./ui";
import { LocationField, RecentLocations } from "./entry-extras";
import { DateField } from "./date-field";
import { useUI } from "./shell";
import { formatLocation } from "../lib/locations";

function goBack(fallback: "/things" | "/plans") {
  Keyboard.dismiss();
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}

export function Workflow({
  title,
  children,
  action,
  back,
  maxWidth = 700,
}: {
  maxWidth?: number;
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  back: () => void;
}) {
  const insets = useSafeAreaInsets();
  const mobile = useWindowDimensions().width < 600;
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={
        Platform.OS === "ios"
          ? "padding"
          : Platform.OS === "android"
            ? "height"
            : undefined
      }
      keyboardVerticalOffset={insets.top}
    >
      <View
        style={{
          backgroundColor: c.paper,
          borderBottomWidth: 1,
          borderColor: c.line,
        }}
      >
        <View
          style={[
            s.row,
            {
              minHeight: mobile ? 56 : 64,
              paddingHorizontal: 12,
              maxWidth: maxWidth + 60,
              width: "100%",
              alignSelf: "center",
            },
          ]}
        >
          <IconButton
            label={`Back from ${title.toLowerCase()}`}
            icon={ArrowLeft}
            onPress={back}
          />
          <Txt
            accessibilityRole="header"
            style={{ flex: 1, fontFamily: f.medium, fontSize: 15 }}
          >
            {title}
          </Txt>
          {action}
        </View>
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{
          padding: mobile ? 16 : 24,
          paddingBottom: Math.max(insets.bottom, 20) + 28,
          maxWidth,
          width: "100%",
          alignSelf: "center",
          gap: mobile ? 16 : 22,
        }}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function MoveItemScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const store = useStore();
  const item = store.data.entries.find(
    (e) => e.id === id && e.kind === "thing",
  );
  return item ? (
    <MoveItem key={item.id} item={item} />
  ) : (
    <Workflow title="Move item" back={() => goBack("/things")}>
      <Empty title="Item not found" detail="It may have been deleted." />
    </Workflow>
  );
}
function MoveItem({ item }: { item: Entry }) {
  const store = useStore();
  const ui = useUI();
  const [location, setLocation] = useState(item.location);
  const save = () => {
    const current = store.data.entries.find((e) => e.id === item.id);
    if (
      !current ||
      !formatLocation(location) ||
      formatLocation(location).length > 300
    )
      return;
    store.saveEntry({
      ...current,
      location: formatLocation(location),
      sample: false,
      updatedAt: new Date().toISOString(),
    });
    goBack("/things");
    ui.notify("Location updated.");
  };
  return (
    <Workflow
      title="Move item"
      back={() => goBack("/things")}
      action={
        <Button
          label="Save location"
          small
          icon={Check}
          onPress={save}
          disabled={
            !formatLocation(location) ||
            formatLocation(location).length > 300 ||
            formatLocation(location) === formatLocation(item.location)
          }
        />
      }
    >
      <Heading size={24}>{item.title}</Heading>
      <View style={s.row}>
        <MapPin size={16} color={c.muted} />
        <Txt style={{ flex: 1, color: c.muted, fontSize: 13 }}>
          Currently: {formatLocation(item.location)}
        </Txt>
      </View>
      <LocationField
        label="New location"
        value={location}
        onChange={setLocation}
        onSubmit={save}
      />
      <RecentLocations value={location} onChange={setLocation} />
    </Workflow>
  );
}

export function WeeklyReviewScreen() {
  const store = useStore();
  const tasks = weeklyUnfinished(store.data.entries, store.today);
  const nextMonday = nextWeekStart(store.today);
  const [selected, setSelected] = useState<string[]>([]);
  const [due, setDue] = useState(nextMonday);
  const [moved, setMoved] = useState<{ ids: string[]; due: string } | null>(
    null,
  );
  const finished =
    moved &&
    moved.ids.every((id) =>
      store.data.entries.some((e) => e.id === id && e.due === moved.due),
    );
  const chosen = tasks.filter((e) => selected.includes(e.id));
  const move = () => {
    if (!chosen.length || !due) return;
    store.reschedule(
      chosen.map((e) => e.id),
      due,
    );
    setSelected([]);
    setMoved({ ids: chosen.map((e) => e.id), due });
  };
  return (
    <Workflow
      title="Weekly review"
      back={() => goBack("/plans")}
      action={
        <Button
          label="Done"
          variant="ghost"
          small
          onPress={() => goBack("/plans")}
        />
      }
    >
      <View style={{ gap: 8 }}>
        <Heading size={24}>Make room for next week.</Heading>
        <Txt style={{ color: c.muted }}>
          Choose unfinished tasks to carry forward. Everything else stays where
          it is.
        </Txt>
        <Txt style={{ color: c.green, fontSize: 12 }}>
          Next week: {dateLabel(nextMonday)} –{" "}
          {dateLabel(addDays(nextMonday, 6))}
        </Txt>
      </View>
      {finished && (
        <View style={[s.card, { backgroundColor: c.sage }]}>
          <Txt accessibilityRole="alert">
            Your chosen tasks have been rescheduled.
          </Txt>
        </View>
      )}
      {!tasks.length ? (
        <Empty
          title="Nothing to carry forward"
          detail="Your tasks for this week are finished. You can plan something new whenever you’re ready."
        />
      ) : (
        <>
          <View style={[s.row, { justifyContent: "space-between" }]}>
            <Txt style={{ color: c.muted, fontSize: 12 }}>
              {tasks.length} unfinished · {chosen.length} selected
            </Txt>
            <Button
              label={
                chosen.length === tasks.length
                  ? "Clear selection"
                  : "Select all"
              }
              small
              variant="ghost"
              onPress={() =>
                setSelected(
                  chosen.length === tasks.length ? [] : tasks.map((e) => e.id),
                )
              }
            />
          </View>
          <View style={[s.card, { paddingVertical: 4, paddingHorizontal: 16 }]}>
            {tasks.map((task) => (
              <Pressable
                key={task.id}
                accessibilityRole="checkbox"
                accessibilityLabel={`Carry forward ${task.title}`}
                accessibilityState={{ checked: selected.includes(task.id) }}
                aria-checked={selected.includes(task.id)}
                onPress={() =>
                  setSelected((ids) =>
                    ids.includes(task.id)
                      ? ids.filter((id) => id !== task.id)
                      : [...ids, task.id],
                  )
                }
                style={({ pressed }) => ({
                  flexDirection: "row",
                  gap: 12,
                  minHeight: 68,
                  alignItems: "center",
                  paddingVertical: 12,
                  borderBottomWidth: 1,
                  borderColor: c.line,
                  opacity: pressed ? 0.6 : 1,
                })}
              >
                <View
                  style={{
                    width: 21,
                    height: 21,
                    borderRadius: 6,
                    borderWidth: 1,
                    borderColor: c.sageMid,
                    backgroundColor: selected.includes(task.id)
                      ? c.sage
                      : c.card,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {selected.includes(task.id) && (
                    <Check size={14} color={c.green} />
                  )}
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Txt>{task.title}</Txt>
                  <Txt style={{ fontSize: 11, color: c.muted }}>
                    {dateLabel(task.due, store.today)}
                  </Txt>
                </View>
              </Pressable>
            ))}
          </View>
          {!!chosen.length && (
            <View style={[s.card, { gap: 16 }]}>
              <DateField
                label="Move selected tasks to"
                today={store.today}
                value={due}
                onChange={setDue}
                shortcuts={[
                  ["Monday", nextMonday],
                  ["Friday", addDays(nextMonday, 4)],
                ]}
              />
              <Button
                label={`Move ${chosen.length} ${chosen.length === 1 ? "task" : "tasks"}`}
                onPress={move}
                disabled={!due}
              />
            </View>
          )}
        </>
      )}
    </Workflow>
  );
}
