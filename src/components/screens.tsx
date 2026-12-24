import { PsyduckMascot } from "./psyduck-mascot";
import { UpNext } from "./up-next";
import { formatLocation } from "../lib/locations";
import React, { useCallback, useEffect, useState } from "react";
import {
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import {
  Archive,
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  Link,
  MapPin,
  Moon,
  Plus,
  Search,
  Sprout,
  Star,
  Settings2,
} from "./icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { getCycleShortcut } from "../lib/cycle/visibility";
import { colors as c, fonts as f } from "../theme";
import {
  addDays,
  dateLabel,
  dayKey,
  Entry,
  makeEntry,
  matches,
  pinnedFirst,
  weeklyUnfinished,
} from "../lib/model";
import { useStore } from "../lib/store";
import { useUI } from "./shell";
import {
  AnimatedProgress,
  Enter,
  usePressMotion,
  useCompletionMotion,
} from "./motion";
import { FilterTabs, InlineOptions } from "./filters";
import { PinButton, PinnedFilter } from "./entry-extras";
import { dayIsComplete, roomPalettes } from "../lib/room";
import { useRoomTime } from "./use-room-time";
import { LittleWindow, RoomPanelGlow } from "./illustration";
import {
  Button,
  cardHover,
  Chip,
  Empty,
  Eyebrow,
  Heading,
  IconButton,
  Input,
  s,
  SectionTitle,
  Tag,
  Txt,
} from "./ui";

export function Page({
  children,
  showExamples = true,
}: {
  children: React.ReactNode;
  showExamples?: boolean;
}) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const store = useStore();
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      keyboardVerticalOffset={insets.top}
      behavior={
        Platform.OS === "ios"
          ? "padding"
          : Platform.OS === "android"
            ? "height"
            : undefined
      }
    >
      <ScrollView
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1 }}
      >
        <Enter
          style={{
            width: "100%",
            maxWidth: 1240,
            alignSelf: "center",
            paddingHorizontal: width >= 1000 ? 42 : 16,
            paddingTop: width >= 1000 ? 24 : 12,
            paddingBottom: width >= 1000 ? 32 : 100,
            gap: 20,
          }}
        >
          {children}
          {showExamples && store.data.entries.some((e) => e.sample) && (
            <View style={styles.sample}>
              <View style={{ flex: 1, gap: 2 }}>
                <Txt style={{ fontSize: 11, fontFamily: f.medium }}>
                  Sample entries
                </Txt>
                <Txt style={{ fontSize: 10, color: c.muted }}>
                  Try them out, or clear them.
                </Txt>
              </View>
              <Button
                small
                label="Clear examples"
                variant="ghost"
                onPress={store.clearExamples}
              />
            </View>
          )}
        </Enter>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
function Intro({
  eyebrow,
  title,
  description,
  action,
  mascot = false,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: React.ReactNode;
  mascot?: boolean;
}) {
  const ui = useUI();
  const introWidth = useWindowDimensions().width;
  const mobile = introWidth < 600;
  return (
    <View style={{ gap: 12 }}>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <View style={{ flex: 1 }}>
          <Eyebrow>{eyebrow}</Eyebrow>
        </View>
        <View style={{ flexDirection: "row", gap: 4 }}>
          <IconButton
            label="Search everything"
            icon={Search}
            onPress={ui.search}
          />
          <IconButton
            label="Settings and reminders"
            icon={Settings2}
            onPress={ui.settings}
          />
        </View>
      </View>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 16,
        }}
      >
        <View
          style={{
            flex: 1,
            minWidth: mobile ? (mascot ? 160 : 210) : 300,
            gap: 7,
          }}
        >
          <Heading size={mobile ? 26 : 36}>{title}</Heading>
          <Txt style={{ color: c.muted, fontSize: 13, lineHeight: 20 }}>
            {description}
          </Txt>
        </View>
        {mascot && (
          <PsyduckMascot size={mobile ? 48 : 56} greet testID="today-mascot" />
        )}
        {introWidth >= 1000 && action}
      </View>
    </View>
  );
}

export function TaskRow({ task }: { task: Entry }) {
  const completion = useCompletionMotion(task.done);
  const motion = usePressMotion();
  const store = useStore();
  const ui = useUI();
  return (
    <View style={styles.taskRow}>
      <Animated.View
        testID={`completion-wash-${task.id}`}
        pointerEvents="none"
        accessible={false}
        aria-hidden
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: c.sageMid, borderRadius: 10 },
          completion.wash,
        ]}
      />
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={`Complete ${task.title}`}
        accessibilityState={{ checked: task.done }}
        aria-checked={task.done}
        onPress={() => store.toggle(task.id)}
        onPressIn={motion.onPressIn}
        onPressOut={motion.onPressOut}
        style={{
          minWidth: 44,
          minHeight: 48,
          alignItems: "flex-start",
          justifyContent: "center",
        }}
      >
        <Animated.View
          style={[
            motion.style,
            styles.checkbox,
            {
              backgroundColor: task.done ? c.sageMid : "transparent",
              borderColor: task.done ? c.sageMid : "#CFD3C8",
            },
          ]}
        >
          {task.done && (
            <Animated.View style={completion.check}>
              <Check size={13} color={c.green} />
            </Animated.View>
          )}
        </Animated.View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Edit ${task.title}`}
        onPress={() => ui.edit(task)}
        style={{ flex: 1, paddingVertical: 15, gap: 7 }}
      >
        <Txt
          style={{
            fontSize: 15,
            fontFamily: f.medium,
            textDecorationLine: task.done ? "line-through" : "none",
            color: task.done ? "#8D9387" : c.ink,
          }}
        >
          {task.title}
        </Txt>
        <View style={[s.row, { gap: 8, flexWrap: "wrap" }]}>
          <Tag
            label={task.category || "Personal"}
            tone={
              task.category === "Home"
                ? "peach"
                : task.category === "Personal"
                  ? "lavender"
                  : "sage"
            }
          />
          <Txt
            style={{
              fontSize: 11,
              color:
                task.due && task.due < store.today && !task.done
                  ? c.peachInk
                  : c.muted,
            }}
          >
            {task.due && task.due < store.today && !task.done
              ? `Waiting since ${dateLabel(task.due)}`
              : dateLabel(task.due)}
            {task.reminderTime ? ` · Reminder ${task.reminderTime}` : ""}
            {task.repeat !== "none" ? ` · ${task.repeat}` : ""}
            {task.subtasks.length > 0
              ? ` · ${task.subtasks.filter((s) => s.done).length}/${task.subtasks.length} steps`
              : ""}
          </Txt>
        </View>
      </Pressable>
      {task.priority && !task.done && (
        <Star size={14} color="#B49A61" fill="#F2E8C5" />
      )}
      <IconButton
        label={`Details for ${task.title}`}
        icon={ChevronRight}
        onPress={() => ui.edit(task)}
      />
    </View>
  );
}

export function TodayScreen() {
  const [cycleShortcut, setCycleShortcut] = useState(false);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      void getCycleShortcut()
        .then((value) => {
          if (active) setCycleShortcut(value);
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }, []),
  );
  const room = useRoomTime();
  const palette = roomPalettes[room.phase];
  const store = useStore();
  const ui = useUI();
  const { width, fontScale } = useWindowDimensions();
  const wide = width >= 1180 && fontScale <= 1.3;
  const mobile = width < 600;
  const [filter, setFilter] = useState("All");
  const [quickTask, setQuickTask] = useState("");
  const [expanded, setExpanded] = useState(false);
  const tasks = store.data.entries.filter(
    (e) =>
      e.kind === "task" &&
      (e.done
        ? e.due === store.today || dayKey(new Date(e.updatedAt)) === store.today
        : !e.due || e.due <= store.today),
  );
  const done = tasks.filter((e) => e.done).length;
  const allDone = dayIsComplete(store.data.entries, store.today);
  const orderedTasks = [...tasks].sort(
    (a, b) =>
      Number(a.done) - Number(b.done) ||
      Number(b.priority) - Number(a.priority) ||
      (a.due || store.today).localeCompare(b.due || store.today),
  );
  const pendingTasks = orderedTasks.filter((task) => !task.done);
  const nextTask = pendingTasks[0];
  const visible = orderedTasks.filter(
    (e) => filter === "All" || (filter === "To do" ? !e.done : e.done),
  );
  const bubbleColor = palette.dark
    ? room.phase === "night"
      ? "#3D4945"
      : "#816352"
    : "#FFFDF5";
  const bubbleTitle = pendingTasks.length
    ? `${pendingTasks.length} ${pendingTasks.length === 1 ? "task" : "tasks"} left`
    : allDone
      ? "All done for today!"
      : "Nothing planned yet.";
  const mascotMessage = (
    <View
      style={[
        s.row,
        {
          flexDirection: mobile ? "column-reverse" : "row",
          gap: mobile ? 10 : 12,
          alignItems: mobile ? "flex-start" : "center",
          width: "100%",
          maxWidth: 480,
          minWidth: 0,
        },
      ]}
    >
      <PsyduckMascot size={mobile ? 48 : 56} greet testID="today-mascot" />
      <View
        testID="psyduck-task-bubble"
        accessible
        accessibilityLiveRegion="polite"
        accessibilityLabel={`${bubbleTitle}${nextTask ? ` Next: ${nextTask.title}` : ""}`}
        style={{
          flexShrink: 1,
          maxWidth: mobile ? "100%" : 360,
          minWidth: 0,
          paddingHorizontal: mobile ? 11 : 14,
          paddingVertical: mobile ? 9 : 11,
          borderRadius: 14,
          borderWidth: 1,
          borderColor: palette.line,
          backgroundColor: bubbleColor,
          gap: 4,
        }}
      >
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: mobile ? 24 : -6,
            top: mobile ? undefined : 21,
            bottom: mobile ? -6 : undefined,
            width: 10,
            height: 10,
            backgroundColor: bubbleColor,
            borderLeftWidth: 1,
            borderBottomWidth: 1,
            borderColor: palette.line,
            transform: [{ rotate: mobile ? "-45deg" : "45deg" }],
          }}
        />
        <Txt
          style={{ fontFamily: f.medium, fontSize: 13, color: palette.text }}
        >
          {bubbleTitle}
        </Txt>
        {nextTask && (
          <Txt
            numberOfLines={2}
            style={{ fontSize: 12, lineHeight: 18, color: palette.muted }}
          >
            Next: {nextTask.title}
          </Txt>
        )}
      </View>
    </View>
  );
  const allThings = store.data.entries.filter((e) => e.kind === "thing");
  const things = [...allThings]
    .sort(
      (a, b) =>
        Number(b.pinned) - Number(a.pinned) ||
        b.updatedAt.localeCompare(a.updatedAt),
    )
    .slice(0, 3);
  const captureTask = () => {
    if (!quickTask.trim()) return;
    store.saveEntry(
      makeEntry("task", { title: quickTask.trim(), due: store.today }),
    );
    setQuickTask("");
    setExpanded(true);
    setFilter("All");
    ui.notify("Task added.");
  };
  const date = new Date(`${store.today}T12:00:00`);
  return (
    <Page>
      <View style={[s.row, { justifyContent: "space-between", gap: 8 }]}>
        <View style={{ flex: 1 }}>
          <Eyebrow>
            {date.toLocaleDateString(undefined, {
              weekday: "short",
              month: "short",
              day: "numeric",
            })}
          </Eyebrow>
        </View>
        <View style={s.row}>
          <IconButton
            label="Search everything"
            icon={Search}
            onPress={ui.search}
          />
          <IconButton
            label="Settings and reminders"
            icon={Settings2}
            onPress={ui.settings}
          />
        </View>
      </View>
      <Heading size={mobile ? 27 : 34}>
        {`${palette.greeting}${store.data.settings.name ? `, ${store.data.settings.name}` : ""}.`}
      </Heading>
      <View
        testID="room-panel"
        style={[
          styles.hero,
          {
            backgroundColor: palette.wall,
            borderColor: palette.line,
            paddingHorizontal: mobile ? 16 : 28,
            paddingVertical: 14,
            flexDirection: "row",
            alignItems: "center",
            gap: mobile ? 10 : 24,
          },
        ]}
      >
        <RoomPanelGlow phase={room.phase} />
        <View testID="psyduck-companion" style={{ flex: 1, minWidth: 0 }}>
          {mascotMessage}
        </View>
        <View testID="hero-window-scene" style={{ flexShrink: 0 }}>
          <LittleWindow
            size={mobile ? Math.min(170, Math.round(width * 0.42)) : 230}
            phase={room.phase}
            complete={allDone}
            day={room.day}
          />
        </View>
      </View>
      <View
        style={{
          flexDirection: wide ? "row" : "column",
          gap: 20,
          alignItems: "flex-start",
        }}
      >
        <View
          testID="today-tasks"
          style={[
            s.card,
            {
              width: wide ? undefined : "100%",
              flex: wide ? 1.6 : undefined,
              minWidth: 0,
              padding: mobile ? 16 : 22,
              gap: 14,
            },
          ]}
        >
          <View
            style={[
              s.row,
              { flexWrap: "wrap", justifyContent: "space-between", gap: 8 },
            ]}
          >
            <Heading size={23}>Today’s tasks</Heading>
            {!!tasks.length && (
              <Txt
                accessibilityLiveRegion="polite"
                style={{ fontSize: 12, color: c.muted }}
              >
                {done} of {tasks.length} done
              </Txt>
            )}
          </View>
          {!!tasks.length && <AnimatedProgress value={done / tasks.length} />}
          <View style={styles.quickInput}>
            <Input
              accessibilityLabel="Quick task"
              value={quickTask}
              onChangeText={setQuickTask}
              returnKeyType="done"
              onSubmitEditing={captureTask}
              placeholder="Add a task…"
              maxLength={160}
              style={{
                flex: 1,
                minWidth: 0,
                fontFamily: f.body,
                fontSize: 14,
                color: c.ink,
                minHeight: 44,
              }}
            />
            <IconButton
              label="Save quick task"
              icon={Plus}
              disabled={!quickTask.trim()}
              onPress={captureTask}
            />
            <IconButton
              label="Add task with details"
              icon={Settings2}
              onPress={() => ui.add("task", store.today)}
            />
          </View>
          {!!tasks.length && (
            <FilterTabs
              label="Task filters"
              options={["All", "To do", "Done"]}
              value={filter}
              onChange={(value) => {
                setFilter(value);
                setExpanded(false);
              }}
            />
          )}
          <View>
            {visible.length ? (
              (expanded ? visible : visible.slice(0, 5)).map((task) => (
                <TaskRow key={task.id} task={task} />
              ))
            ) : (
              <View style={{ paddingVertical: 20, gap: 6 }}>
                <Txt style={{ fontFamily: f.medium }}>
                  {filter === "Done"
                    ? "No completed tasks yet"
                    : "Nothing to do right now"}
                </Txt>
                {filter !== "Done" && (
                  <Txt style={{ color: c.muted, fontSize: 12 }}>
                    Add a task above whenever you need to.
                  </Txt>
                )}
              </View>
            )}
          </View>
          {visible.length > 5 && (
            <View style={{ alignSelf: "flex-start" }}>
              <Button
                small
                variant="ghost"
                label={
                  expanded
                    ? "Show fewer tasks"
                    : `Show all ${visible.length} tasks`
                }
                onPress={() => setExpanded(!expanded)}
              />
            </View>
          )}
          <View
            testID="evening-review-card"
            style={[
              s.row,
              {
                flexWrap: "wrap",
                justifyContent: "space-between",
                borderTopWidth: 1,
                borderColor: c.line,
                paddingTop: 8,
              },
            ]}
          >
            <Button
              label="Review today"
              icon={Moon}
              small
              variant="ghost"
              onPress={() => ui.review("review")}
            />
            <Button
              label="All plans"
              icon={ArrowRight}
              small
              variant="ghost"
              onPress={() => router.navigate("/plans")}
            />
          </View>
        </View>
        <View
          style={{
            width: wide ? undefined : "100%",
            flex: wide ? 1 : undefined,
            minWidth: 0,
            gap: 18,
          }}
        >
          <View
            testID="today-things"
            style={[s.card, { padding: mobile ? 16 : 20, gap: 6 }]}
          >
            <View
              style={[
                s.row,
                { justifyContent: "space-between", flexWrap: "wrap" },
              ]}
            >
              <Heading size={21}>Find your things</Heading>
              <Button
                label="View all items"
                small
                variant="ghost"
                onPress={() => router.navigate("/things")}
              />
            </View>
            {!!things.length && (
              <Txt style={{ fontSize: 12, color: c.muted, marginBottom: 4 }}>
                {things.some((e) => e.pinned)
                  ? "Pinned & recent"
                  : "Recently saved"}
              </Txt>
            )}
            {things.map((thing, i) => (
              <Pressable
                key={thing.id}
                accessibilityRole="button"
                accessibilityLabel={`Open ${thing.title}`}
                onPress={() => ui.edit(thing)}
                style={({ pressed }) => [
                  s.row,
                  {
                    paddingVertical: 14,
                    gap: 12,
                    borderTopWidth: i ? 1 : 0,
                    borderColor: c.line,
                    backgroundColor: pressed ? c.inset : "transparent",
                    borderRadius: 6,
                  },
                ]}
              >
                <View style={[styles.iconTile, { backgroundColor: c.sage }]}>
                  <MapPin size={17} color={c.green} />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Txt
                    numberOfLines={2}
                    style={{ fontFamily: f.medium, fontSize: 14 }}
                  >
                    {thing.title}
                  </Txt>
                  <Txt
                    numberOfLines={2}
                    style={{ color: c.muted, fontSize: 12, lineHeight: 18 }}
                  >
                    {formatLocation(thing.location) || "No location yet"}
                  </Txt>
                </View>
                <ChevronRight size={16} color={c.muted} />
              </Pressable>
            ))}
            {!things.length && (
              <View style={{ gap: 10, paddingTop: 8 }}>
                <Txt style={{ fontSize: 13, color: c.muted }}>
                  Save an item and where you keep it.
                </Txt>
                <View style={{ alignSelf: "flex-start" }}>
                  <Button
                    label="Add an item"
                    icon={Plus}
                    small
                    variant="secondary"
                    onPress={() => ui.add("thing")}
                  />
                </View>
              </View>
            )}
          </View>
          <UpNext />
          {cycleShortcut && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open My cycle"
              onPress={() => router.push("/my-cycle")}
              style={({ pressed }) => [
                s.card,
                s.row,
                {
                  padding: 16,
                  gap: 12,
                  backgroundColor: pressed ? c.inset : c.card,
                },
              ]}
            >
              <BookOpen size={18} color={c.green} />
              <View style={{ flex: 1, gap: 3 }}>
                <Txt style={{ fontFamily: f.medium, fontSize: 13 }}>
                  My cycle
                </Txt>
                <Txt style={{ fontSize: 12, color: c.muted }}>
                  Private journal
                </Txt>
              </View>
              <ChevronRight size={16} color={c.muted} />
            </Pressable>
          )}
        </View>
      </View>
    </Page>
  );
}

export function ThingsScreen() {
  const { data } = useStore();
  const ui = useUI();
  const { width } = useWindowDimensions();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const things = data.entries.filter((e) => e.kind === "thing");
  const categories = [
    "All",
    ...new Set(things.map((e) => e.category).filter(Boolean)),
  ];
  const filtered = things
    .filter(
      (e) =>
        (filter === "All" || e.category === filter) &&
        matches(e, query) &&
        (!pinnedOnly || e.pinned),
    )
    .sort(pinnedFirst);
  return (
    <Page>
      <Intro
        eyebrow="MY THINGS"
        title="Saved places"
        description="Find your things by name or location."
        action={
          <Button
            small
            label="Add a thing"
            icon={Plus}
            onPress={() => ui.add("thing")}
          />
        }
      />
      <View style={[s.row, s.input, { backgroundColor: c.card }]}>
        <Search size={19} color={c.muted} />
        <Input
          accessibilityLabel="Find an item"
          placeholder="Search items or locations…"
          placeholderTextColor={c.muted}
          value={query}
          onChangeText={setQuery}
          style={{
            flex: 1,
            minHeight: 28,
            fontFamily: f.body,
            color: c.ink,
            fontSize: 13,
          }}
        />
      </View>
      <FilterTabs
        label="Item categories"
        options={categories}
        value={filter}
        onChange={setFilter}
        trailing={
          <PinnedFilter
            selected={pinnedOnly}
            onPress={() => setPinnedOnly(!pinnedOnly)}
          />
        }
      />
      {!filtered.length ? (
        <Empty
          illustration={!things.length ? <PsyduckMascot /> : undefined}
          title={things.length ? "No items found" : "Add your first item"}
          detail={
            things.length
              ? "Try another search or category."
              : "Save a name and location. No photo needed."
          }
          action="Add a thing"
          onPress={() => ui.add("thing")}
        />
      ) : (
        <View style={styles.grid}>
          {filtered.map((thing, i) => (
            <View
              key={thing.id}
              testID="item-card"
              style={[
                s.card,
                {
                  width:
                    width >= 1250 ? "31.8%" : width >= 700 ? "48.5%" : "100%",
                  padding: 16,
                  gap: 8,
                },
              ]}
            >
              <Pressable
                accessibilityRole="button"
                onPress={() => ui.edit(thing)}
                style={({ pressed }) => ({
                  gap: 10,
                  opacity: pressed ? 0.65 : 1,
                })}
              >
                <View style={[s.row, { justifyContent: "space-between" }]}>
                  <Archive color={c.green} size={22} />
                  <Tag
                    label={thing.category || "Unsorted"}
                    tone={i % 2 ? "sage" : "peach"}
                  />
                </View>
                <Heading size={18}>{thing.title}</Heading>
                <View style={[s.row, { alignItems: "flex-start", gap: 7 }]}>
                  <MapPin color={c.green} size={15} />
                  <Txt style={{ flex: 1, fontSize: 12, lineHeight: 20 }}>
                    {formatLocation(thing.location)}
                  </Txt>
                </View>
                {!!thing.note && (
                  <Txt
                    numberOfLines={2}
                    style={{ color: c.muted, fontSize: 12 }}
                  >
                    {thing.note}
                  </Txt>
                )}
              </Pressable>
              <View
                style={[
                  s.row,
                  {
                    justifyContent: "space-between",
                    borderTopWidth: 1,
                    borderColor: c.line,
                    marginTop: 6,
                  },
                ]}
              >
                <PinButton entry={thing} />
                <Button
                  small
                  variant="ghost"
                  label="Move item"
                  icon={MapPin}
                  onPress={() =>
                    router.push({
                      pathname: "/move-item",
                      params: { id: thing.id },
                    })
                  }
                />
              </View>
            </View>
          ))}
        </View>
      )}
      <View
        style={[
          s.card,
          {
            backgroundColor: c.sage,
            flexDirection: "row",
            alignItems: "center",
            gap: 15,
          },
        ]}
      >
        <MapPin size={24} color={c.green} />
        <View style={{ flex: 1 }}>
          <Txt style={{ fontFamily: f.medium, fontSize: 13 }}>
            Be specific about the location
          </Txt>
          <Txt style={{ fontSize: 12, color: c.muted, marginTop: 4 }}>
            Add each place in order: Home → Bedroom → Wardrobe → Top shelf. Use
            commas or the Add level button; the arrows are added for you.
          </Txt>
        </View>
      </View>
    </Page>
  );
}

export function SavedScreen() {
  const store = useStore();
  const { data } = store;
  const ui = useUI();
  const { width } = useWindowDimensions();
  const [filter, setFilter] = useState("Everything");
  const [list, setList] = useState("All lists");
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [wishStatus, setWishStatus] = useState("all");
  const { setAddKind } = ui;
  useEffect(() => {
    setAddKind(filter === "Wishlists" ? "wish" : "note");
  }, [filter, setAddKind]);
  const saved = data.entries.filter(
    (e) => e.kind === "note" || e.kind === "wish",
  );
  const lists = [
    ...new Set(
      saved
        .filter((e) => e.kind === "wish")
        .map((e) => e.category || "Personal"),
    ),
  ];
  const visible = saved
    .filter(
      (e) =>
        (!pinnedOnly || e.pinned) &&
        (filter === "Everything" ||
          (filter === "Notes"
            ? e.kind === "note"
            : e.kind === "wish" &&
              (list === "All lists" || e.category === list) &&
              (wishStatus === "all" ||
                e.bought === (wishStatus === "bought")))),
    )
    .sort(pinnedFirst);
  return (
    <Page>
      <Intro
        eyebrow="SAVED"
        title="Notes & wishlists"
        description="Your notes, links, and wishlists."
        action={
          <Button
            small
            label={filter === "Wishlists" ? "Add a wish" : "Write a note"}
            icon={Plus}
            onPress={() => ui.add(filter === "Wishlists" ? "wish" : "note")}
          />
        }
      />
      <FilterTabs
        label="Saved filters"
        options={["Everything", "Notes", "Wishlists"]}
        value={filter}
        onChange={setFilter}
        trailing={
          <PinnedFilter
            selected={pinnedOnly}
            onPress={() => setPinnedOnly(!pinnedOnly)}
          />
        }
      />
      {filter === "Wishlists" && (
        <InlineOptions
          label="Wishlist status"
          value={wishStatus}
          onChange={setWishStatus}
          options={[
            { value: "all", label: "All wishes" },
            { value: "wanted", label: "Want" },
            { value: "bought", label: "Bought" },
          ]}
        />
      )}
      {filter === "Wishlists" && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 7 }}
          style={{ flexGrow: 0, marginTop: -10 }}
        >
          {["All lists", ...lists].map((label) => (
            <Chip
              key={label}
              label={label}
              active={list === label}
              onPress={() => setList(label)}
            />
          ))}
        </ScrollView>
      )}
      {!visible.length ? (
        <Empty
          illustration={!saved.length ? <PsyduckMascot /> : undefined}
          title={saved.length ? "No matching entries" : "Nothing saved yet"}
          detail={
            saved.length
              ? "Try another filter or pin something you use often."
              : "Add a note, link, or wish."
          }
          action={filter === "Wishlists" ? "Add a wish" : "Add a note"}
          onPress={() => ui.add(filter === "Wishlists" ? "wish" : "note")}
        />
      ) : (
        <View style={styles.grid}>
          {visible.map((entry, i) => (
            <View
              key={entry.id}
              testID="saved-card"
              style={[
                s.card,
                {
                  width:
                    width >= 1250 ? "31.8%" : width >= 700 ? "48.5%" : "100%",
                  padding: 16,
                  gap: 8,
                  backgroundColor:
                    entry.kind === "wish"
                      ? "#F5F0F4"
                      : i % 2
                        ? "#F1F4EC"
                        : "#F8F3E7",
                },
              ]}
            >
              <Pressable
                accessibilityRole="button"
                onPress={() => ui.edit(entry)}
                style={({ pressed }) => ({
                  gap: 10,
                  opacity: pressed ? 0.65 : 1,
                })}
              >
                <View style={[s.row, { justifyContent: "space-between" }]}>
                  {entry.kind === "wish" ? (
                    <Heart size={20} color={c.lavenderInk} />
                  ) : (
                    <BookOpen size={20} color="#98835C" />
                  )}
                  <Tag
                    label={
                      entry.kind === "wish"
                        ? entry.category || "Wishlist"
                        : "Note"
                    }
                    tone={entry.kind === "wish" ? "lavender" : "yellow"}
                  />
                </View>
                <Heading size={18}>{entry.title}</Heading>
                {!!entry.note && (
                  <Txt
                    numberOfLines={4}
                    style={{ color: c.muted, fontSize: 12, lineHeight: 22 }}
                  >
                    {entry.note}
                  </Txt>
                )}
                {entry.kind === "wish" && (
                  <View style={s.wrap}>
                    {!!entry.price && (
                      <Txt
                        style={{
                          color: c.ink,
                          fontFamily: f.medium,
                          fontSize: 13,
                        }}
                      >
                        {entry.price}
                      </Txt>
                    )}
                    {entry.priority && <Tag label="Priority" tone="yellow" />}
                    {entry.bought && <Tag label="Bought" tone="sage" />}
                  </View>
                )}
                <View style={[s.row, { justifyContent: "space-between" }]}>
                  <Txt style={{ color: c.muted, fontSize: 10 }}>Private</Txt>
                  {!!entry.url && <Link size={14} color={c.muted} />}
                </View>
              </Pressable>
              <View
                style={[
                  s.row,
                  {
                    justifyContent: "space-between",
                    borderTopWidth: 1,
                    borderColor: c.line,
                    marginTop: 6,
                  },
                ]}
              >
                <PinButton entry={entry} />
                {entry.kind === "wish" && (
                  <Button
                    label={entry.bought ? "Want again" : "Mark bought"}
                    variant="ghost"
                    small
                    icon={Check}
                    onPress={() =>
                      store.saveEntry({
                        ...entry,
                        bought: !entry.bought,
                        sample: false,
                        updatedAt: new Date().toISOString(),
                      })
                    }
                  />
                )}
              </View>
            </View>
          ))}
        </View>
      )}
    </Page>
  );
}

export function PlansScreen() {
  const store = useStore();
  const ui = useUI();
  const { width, fontScale } = useWindowDimensions();
  const stackedCalendar = width < 380 || fontScale > 1.2;
  const [selected, setSelected] = useState(store.today);
  const base = new Date(`${selected}T12:00:00`);
  const monday = addDays(selected, -((base.getDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const tasks = store.data.entries.filter(
    (e) => e.kind === "task" && e.due === selected,
  );
  const goals = store.data.entries.filter((e) => e.kind === "goal");
  return (
    <Page>
      <Intro
        eyebrow="PLANS & GOALS"
        title="Plans & goals"
        description="Your week, one day at a time."
        action={
          <Button
            small
            label="Add a goal"
            icon={Plus}
            onPress={() => ui.add("goal")}
          />
        }
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Weekly review"
        onPress={() => router.push("/weekly-review")}
        style={({ pressed }) => [
          s.card,
          s.row,
          { padding: 14, backgroundColor: c.sage, opacity: pressed ? 0.7 : 1 },
        ]}
      >
        <View style={{ flex: 1, gap: 3 }}>
          <Txt style={{ fontFamily: f.medium, fontSize: 15 }}>
            Weekly review
          </Txt>
          <Txt style={{ fontSize: 12, color: c.muted }}>
            {weeklyUnfinished(store.data.entries, store.today).length}{" "}
            unfinished tasks to review
          </Txt>
        </View>
        <ChevronRight size={18} color={c.green} />
      </Pressable>
      <View style={s.card}>
        <View
          style={[
            s.row,
            {
              justifyContent: "space-between",
              flexDirection: stackedCalendar ? "column" : "row",
              alignItems: stackedCalendar ? "stretch" : "center",
              flexWrap: stackedCalendar ? "nowrap" : "wrap",
              gap: 4,
              marginBottom: 10,
            },
          ]}
        >
          <View
            style={{
              flex: stackedCalendar ? undefined : 1,
              minWidth: 110,
              gap: 3,
            }}
          >
            <Heading size={20}>This week</Heading>
            <Txt style={{ fontSize: 11, color: c.muted }}>
              {dateLabel(monday)} – {dateLabel(addDays(monday, 6))}
            </Txt>
          </View>
          <View style={[s.row, { gap: 0, justifyContent: "space-between" }]}>
            <IconButton
              label="Previous week"
              icon={ChevronLeft}
              onPress={() => setSelected(addDays(selected, -7))}
            />
            <Button
              small
              variant="ghost"
              label="Today"
              accessibilityLabel="This week"
              onPress={() => setSelected(store.today)}
            />
            <IconButton
              label="Next week"
              icon={ChevronRight}
              onPress={() => setSelected(addDays(selected, 7))}
            />
          </View>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ flexGrow: 1, gap: 3 }}
        >
          {week.map((date) => {
            const d = new Date(`${date}T12:00:00`);
            const count = store.data.entries.filter(
              (e) => e.kind === "task" && e.due === date && !e.done,
            ).length;
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={d.toLocaleDateString(undefined, {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                })}
                accessibilityState={{ selected: selected === date }}
                aria-selected={selected === date}
                key={date}
                onPress={() => setSelected(date)}
                style={{
                  flexGrow: 1,
                  flexBasis: 0,
                  minWidth: fontScale > 1.2 ? 44 : 0,
                  alignItems: "center",
                  paddingVertical: 8,
                  gap: 3,
                  borderRadius: 12,
                  backgroundColor:
                    selected === date
                      ? c.green
                      : date === store.today
                        ? c.sage
                        : c.paper,
                }}
              >
                <Txt
                  style={{
                    fontSize: 10,
                    color: selected === date ? "#E0E7DA" : c.muted,
                  }}
                >
                  {d
                    .toLocaleDateString(undefined, { weekday: "short" })
                    .slice(0, 3)}
                </Txt>
                <Txt
                  style={{
                    fontFamily: f.serif,
                    fontSize: width < 500 ? 18 : 24,
                    lineHeight: 26,
                    color: selected === date ? c.white : c.ink,
                  }}
                >
                  {d.getDate()}
                </Txt>
                <View
                  style={{
                    width: 4,
                    height: 4,
                    borderRadius: 2,
                    backgroundColor: count
                      ? selected === date
                        ? "#D9E3C9"
                        : c.green
                      : "transparent",
                  }}
                />
              </Pressable>
            );
          })}
        </ScrollView>
        <View style={{ marginTop: 16 }}>
          <SectionTitle
            title={dateLabel(selected)}
            action="Add a task"
            onPress={() => ui.add("task", selected)}
          />
          {tasks.length ? (
            tasks.map((task) => <TaskRow key={task.id} task={task} />)
          ) : (
            <Txt style={{ color: c.muted, fontSize: 13, paddingVertical: 20 }}>
              No tasks planned for this day.
            </Txt>
          )}
        </View>
      </View>
      <View>
        <SectionTitle
          title="Your goals"
          action="New goal"
          onPress={() => ui.add("goal")}
        />
        {!goals.length ? (
          <Empty
            title="What are you working toward?"
            detail="Add a goal and track your progress."
            action="Add a goal"
            onPress={() => ui.add("goal")}
          />
        ) : (
          <View style={styles.grid}>
            {goals.map((goal) => (
              <Pressable
                accessibilityRole="button"
                key={goal.id}
                onPress={() => ui.edit(goal)}
                style={({
                  hovered = false,
                  pressed,
                }: {
                  hovered?: boolean;
                  pressed: boolean;
                }) => [
                  s.card,
                  { width: width >= 700 ? "48.5%" : "100%", gap: 17 },
                  cardHover(hovered, pressed),
                ]}
              >
                <View style={[s.row, { justifyContent: "space-between" }]}>
                  <Sprout size={25} color={c.green} />
                  <Tag
                    label={goal.progress === 100 ? "Complete" : goal.category}
                  />
                </View>
                <Heading size={19}>{goal.title}</Heading>
                <Txt style={{ color: c.muted, fontSize: 12 }}>{goal.note}</Txt>
                <AnimatedProgress value={goal.progress / 100} />
                <View style={[s.row, { justifyContent: "space-between" }]}>
                  <Txt style={{ color: c.green, fontSize: 11 }}>
                    {goal.progress}% of the way
                  </Txt>
                  <Txt style={{ fontSize: 11, color: c.muted }}>
                    {goal.due ? `By ${dateLabel(goal.due)}` : "No target date"}
                  </Txt>
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </View>
    </Page>
  );
}
const styles = StyleSheet.create({
  hero: {
    backgroundColor: "#EAF0E2",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#DEE6D4",
    overflow: "hidden",
    justifyContent: "center",
    flexDirection: "row",
    alignItems: "center",
  },
  tinyDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: "#81976E" },
  dateBadge: {
    backgroundColor: "#F2EFE5",
    borderWidth: 1,
    borderColor: "#EAE5D8",
    borderRadius: 25,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    paddingHorizontal: 15,
    paddingVertical: 10,
  },
  taskRow: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderColor: "#EEEFE8",
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.3,
    alignItems: "center",
    justifyContent: "center",
  },
  iconTile: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  quickInput: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 11,
    minHeight: 54,
    backgroundColor: "#FFFEF9",
    borderWidth: 1,
    borderColor: "#E5DFD1",
    borderRadius: 9,
  },
  sample: {
    borderTopWidth: 1,
    borderColor: c.line,
    paddingTop: 19,
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 17 },
});
