import { TimeField } from "./time-field";
import { taskReminderPlan } from "../lib/task-reminder-plan";
import { DraftFooter } from "./draft-footer";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Switch,
  useWindowDimensions,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Archive,
  ArrowLeft,
  BookOpen,
  Check,
  ChevronDown,
  Heart,
  Link,
  Minus,
  Plus,
  Sprout,
  Star,
  Trash2,
} from "./icons";
import { colors as c, fonts as f } from "../theme";
import { dateSchema, Entry, entrySchema, Kind, makeEntry } from "../lib/model";
import { clearDraft, readDraft, writeDraft } from "../lib/drafts";
import { useStore } from "../lib/store";
import { useUI } from "./shell";
import { Button, Empty, Field, IconButton, Input, s, Txt } from "./ui";
import { InlineOptions } from "./filters";
import { AnimatedProgress, Enter } from "./motion";
import { WritingLight } from "./illustration";
import { DateField } from "./date-field";
import { formatLocation } from "../lib/locations";
import { LocationField, RecentLocations, SubtaskEditor } from "./entry-extras";

const kinds = {
  task: {
    name: "task",
    icon: Check,
    placeholder: "What needs doing?",
    hint: "A clear next step.",
  },
  thing: {
    name: "item",
    icon: Archive,
    placeholder: "Item name",
    hint: "A name and a place to find it.",
  },
  note: {
    name: "note",
    icon: BookOpen,
    placeholder: "Untitled note",
    hint: "Room for a thought, big or small.",
  },
  wish: {
    name: "wish",
    icon: Heart,
    placeholder: "What’s on your wishlist?",
    hint: "Something to look forward to.",
  },
  goal: {
    name: "goal",
    icon: Sprout,
    placeholder: "Goal name",
    hint: "An intention you can come back to.",
  },
};
export function EntryScreen() {
  const params = useLocalSearchParams<{
    id?: string;
    kind?: string;
    due?: string;
    from?: string;
  }>();
  const { data } = useStore();
  const kind: Kind =
    params.kind && Object.hasOwn(kinds, params.kind)
      ? (params.kind as Kind)
      : "task";
  const initial = params.id
    ? data.entries.find((e) => e.id === params.id)
    : undefined;
  const fallback =
    params.from && ["/", "/things", "/saved", "/plans"].includes(params.from)
      ? params.from
      : "/";
  const back = () => {
    Keyboard.dismiss();
    if (router.canGoBack()) router.back();
    else router.replace(fallback as "/");
  };
  if (params.id && !initial)
    return (
      <View style={{ flex: 1, padding: 24, justifyContent: "center" }}>
        <Empty
          title="Entry not found"
          detail="It may have been deleted."
          action="Go back"
          onPress={back}
        />
      </View>
    );
  return (
    <EntryForm
      key={params.id || kind}
      initial={initial}
      kind={initial?.kind || kind}
      due={
        params.due && dateSchema.safeParse(params.due).success
          ? params.due
          : undefined
      }
      back={back}
    />
  );
}

function EntryForm({
  initial,
  kind,
  due,
  back,
}: {
  initial?: Entry;
  kind: Kind;
  due?: string;
  back: () => void;
}) {
  const store = useStore();
  const ui = useUI();
  const insets = useSafeAreaInsets();
  const width = useWindowDimensions().width;
  const [base] = useState<Entry>(
    () =>
      initial || {
        ...makeEntry(kind, {
          due: due ?? (kind === "task" ? store.today : ""),
        }),
        title: "",
      },
  );
  const [entry, setEntry] = useState(base);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [details, setDetails] = useState(
    !!(initial?.note && kind !== "note") || !!(initial?.url && kind === "note"),
  );
  const [deleting, setDeleting] = useState(false);
  const draftKey = initial ? `edit:${base.id}` : `new:${kind}`;
  const baseUpdatedAt = initial ? base.updatedAt : "";
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const dirty = JSON.stringify(entry) !== JSON.stringify(base);
  const config = kinds[kind];
  const savedIds = useRef(new Set(store.data.entries.map((e) => e.id)));
  useEffect(() => {
    let active = true;
    void readDraft(draftKey, baseUpdatedAt)
      .then((draft) => {
        if (!active) return;
        if (
          draft &&
          draft.kind === kind &&
          (baseUpdatedAt || !savedIds.current.has(draft.id))
        ) {
          setEntry(draft);
          setStatus("Draft restored");
        }
        setReady(true);
      })
      .catch(() => {
        if (active) {
          setReady(true);
          setStatus("Drafts unavailable on this device");
        }
      });
    return () => {
      active = false;
    };
  }, [draftKey, baseUpdatedAt, kind]);
  useEffect(() => {
    if (!ready) return;
    let active = true;
    const operation = dirty
      ? writeDraft(draftKey, { entry, baseUpdatedAt })
      : clearDraft(draftKey);
    void operation
      .then(() => {
        if (active) setStatus(dirty ? "Draft saved" : "");
      })
      .catch(() => {
        if (active) setStatus("Draft not saved — keep this screen open");
      });
    return () => {
      active = false;
    };
  }, [entry, ready, dirty, draftKey, baseUpdatedAt]);
  const patch = (values: Partial<Entry>) => {
    setEntry((e) => ({ ...e, ...values }));
    setError("");
    setStatus("Saving draft…");
  };
  const leave = async () => {
    if (busy) return;
    if (dirty) {
      try {
        await writeDraft(draftKey, { entry, baseUpdatedAt });
      } catch {
        setError(
          "Couldn’t keep your draft. Save the entry or use Discard draft below.",
        );
        return;
      }
    }
    back();
  };
  const save = async () => {
    const title =
      entry.title.trim() ||
      (kind === "note" ? entry.note.trim().split("\n")[0].slice(0, 160) : "");
    if (!title) {
      setError("Add a title and check the details.");
      scroll.current?.scrollTo({ y: 0, animated: false });
      return;
    }
    if (kind === "thing" && !formatLocation(entry.location)) {
      setError("Add a location so you can find this later.");
      return;
    }
    if (entry.subtasks.some((step) => !step.title.trim())) {
      setError("Name each subtask or remove the empty step.");
      return;
    }
    if (entry.url && !/^https?:\/\/\S+$/i.test(entry.url)) {
      setDetails(true);
      setError("Links should start with https:// or http://.");
      return;
    }
    const result = entrySchema.safeParse({
      ...entry,
      title,
      location:
        kind === "thing"
          ? formatLocation(entry.location)
          : entry.location.trim(),
      category: entry.category.trim() || "Personal",
      sample: false,
      updatedAt: new Date().toISOString(),
    });
    if (!result.success) {
      setError(
        kind === "goal"
          ? "Progress must be between 0 and 100."
          : "Check the details and try again.",
      );
      return;
    }
    setBusy(true);
    try {
      if (
        result.data.kind === "task" &&
        result.data.reminderTime &&
        !result.data.done
      ) {
        if (!taskReminderPlan([result.data]).length)
          throw new Error("Choose a future date and time for the reminder.");
        await store.saveTimedEntry(result.data);
      } else store.saveEntry(result.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t save the reminder.");
      setBusy(false);
      return;
    }
    try {
      await clearDraft(draftKey);
    } catch {
      /* A saved entry takes precedence over an older edit draft. */
    }
    back();
    ui.notify(
      initial
        ? "Changes saved."
        : `${config.name[0].toUpperCase() + config.name.slice(1)} added.`,
    );
  };
  const wishlists = [
    ...new Set([
      "Personal",
      ...store.data.entries
        .filter((e) => e.kind === "wish")
        .map((e) => e.category),
    ]),
  ].slice(0, 5);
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
          style={{
            width: "100%",
            maxWidth: 760,
            alignSelf: "center",
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            minHeight: width < 600 ? 56 : 64,
            paddingHorizontal: width < 600 ? 12 : 24,
          }}
        >
          <IconButton
            label="Back from editor"
            icon={ArrowLeft}
            onPress={() => void leave()}
          />
          <View style={{ flex: 1 }}>
            <Txt
              accessibilityRole="header"
              style={{ fontFamily: f.medium, fontSize: 15 }}
            >
              {initial ? "Edit" : "New"} {config.name}
            </Txt>
          </View>
          <Button
            small
            label={
              busy
                ? "Saving…"
                : initial
                  ? "Save changes"
                  : `Save ${kind === "thing" ? "thing" : kind}`
            }
            icon={Check}
            onPress={() => void save()}
            disabled={!ready || busy}
          />
        </View>
        {!!error && (
          <Txt
            accessibilityRole="alert"
            style={{
              color: c.danger,
              paddingHorizontal: 22,
              paddingBottom: 12,
              alignSelf: "center",
              width: "100%",
              maxWidth: 760,
              fontSize: 13,
            }}
          >
            {error}
          </Txt>
        )}
      </View>
      {!ready ? (
        <View style={{ flex: 1, justifyContent: "center" }}>
          <ActivityIndicator color={c.green} />
        </View>
      ) : (
        <ScrollView
          ref={scroll}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          automaticallyAdjustKeyboardInsets={false}
          contentContainerStyle={{ flexGrow: 1 }}
        >
          <Enter
            style={{
              width: "100%",
              maxWidth: 700,
              alignSelf: "center",
              paddingHorizontal: width < 600 ? 16 : 30,
              paddingTop: width < 600 ? 16 : 26,
              paddingBottom: Math.max(insets.bottom, 20) + 28,
              gap: width < 600 ? 18 : 24,
            }}
          >
            <View style={{ gap: 10 }}>
              <View style={[s.row, { gap: 8 }]}>
                <config.icon size={17} color={c.green} />
                <Txt style={{ flex: 1, fontSize: 12, color: c.muted }}>
                  {config.hint}
                </Txt>
              </View>
              <Input
                accessibilityLabel="Title"
                placeholder={config.placeholder}
                value={entry.title}
                onChangeText={(title) => patch({ title })}
                maxLength={160}
                placeholderTextColor={c.placeholder}
                style={{
                  fontFamily: f.medium,
                  color: c.ink,
                  fontSize: width < 600 ? 16 : 20,
                  lineHeight: width < 600 ? 24 : 28,
                  includeFontPadding: false,
                  textAlignVertical: "top",
                  backgroundColor: c.input,
                  borderWidth: 1,
                  borderColor: c.inputBorder,
                  borderRadius: 12,
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                  minHeight: 48,
                }}
                multiline
                scrollEnabled={false}
                autoFocus={Platform.OS === "web" && width >= 1000}
              />
            </View>
            {kind === "task" && (
              <View style={panel}>
                <DateField
                  value={entry.due}
                  onChange={(due) => patch({ due })}
                  today={store.today}
                />
                <View style={{ gap: 8 }}>
                  <View style={[s.row, { justifyContent: "space-between" }]}>
                    <Txt style={{ fontSize: 13 }}>Task reminder</Txt>
                    <Switch
                      accessibilityLabel="Task reminder"
                      value={!!entry.reminderTime}
                      onValueChange={(enabled) =>
                        patch({ reminderTime: enabled ? "09:00" : "" })
                      }
                      trackColor={{ true: c.green, false: c.line }}
                    />
                  </View>
                  {!!entry.reminderTime && (
                    <TimeField
                      label="Remind me at"
                      value={entry.reminderTime}
                      onChange={(reminderTime) => patch({ reminderTime })}
                    />
                  )}
                  {!!entry.reminderTime && (
                    <Txt style={{ fontSize: 11, color: c.muted }}>
                      {Platform.OS === "web"
                        ? "Saved here. Alerts work in the installed phone app."
                        : "Uses the task date and your phone’s local time."}
                    </Txt>
                  )}
                </View>
                <View style={divider} />
                <View style={{ gap: 10 }}>
                  <Txt style={label}>Repeat after completing</Txt>
                  <InlineOptions
                    label="Task recurrence"
                    value={entry.repeat}
                    onChange={(repeat) => patch({ repeat })}
                    options={[
                      { value: "none", label: "Never" },
                      { value: "daily", label: "Daily" },
                      { value: "weekly", label: "Weekly" },
                    ]}
                  />
                </View>
                <View style={divider} />
                <View style={[s.row, { justifyContent: "space-between" }]}>
                  <View style={s.row}>
                    <Star
                      size={16}
                      color={entry.priority ? "#A88F51" : c.muted}
                    />
                    <Txt style={label}>Priority</Txt>
                  </View>
                  <Switch
                    accessibilityLabel="Make this a priority"
                    value={entry.priority}
                    onValueChange={(priority) => patch({ priority })}
                    trackColor={{ true: c.green, false: c.line }}
                  />
                </View>
              </View>
            )}
            {kind === "task" && (
              <SubtaskEditor
                value={entry.subtasks}
                onChange={(subtasks) => patch({ subtasks })}
              />
            )}
            {kind === "thing" && (
              <View style={{ gap: 16 }}>
                <LocationField
                  label="Where is it?"
                  value={entry.location}
                  onChange={(location) => patch({ location })}
                />
                <RecentLocations
                  value={entry.location}
                  onChange={(location) => patch({ location })}
                />
              </View>
            )}
            {kind === "note" && (
              <WritingLight>
                <Field
                  label="Notes"
                  value={entry.note}
                  onChangeText={(note) => patch({ note })}
                  placeholder="Start writing…"
                  multiline
                  maxLength={10000}
                  style={{
                    minHeight: width < 600 ? 180 : 240,
                    backgroundColor: c.input,
                    borderWidth: 1,
                    borderColor: c.inputBorder,
                    paddingHorizontal: 14,
                    fontSize: 14,
                    lineHeight: 23,
                    borderRadius: 6,
                  }}
                />
              </WritingLight>
            )}
            {kind === "wish" && (
              <View style={{ gap: 18 }}>
                <Field
                  label="Wishlist"
                  placeholder="e.g. For our home"
                  value={entry.category}
                  onChangeText={(category) => patch({ category })}
                  maxLength={80}
                />
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={{ gap: 12 }}
                >
                  {wishlists.map((name) => (
                    <Pressable
                      accessibilityRole="button"
                      key={name}
                      onPress={() => patch({ category: name })}
                      style={{ minHeight: 44, justifyContent: "center" }}
                    >
                      <Txt
                        style={{
                          fontSize: 12,
                          color: entry.category === name ? c.green : c.muted,
                          fontFamily: entry.category === name ? f.bold : f.body,
                        }}
                      >
                        {name}
                      </Txt>
                    </Pressable>
                  ))}
                </ScrollView>
                <Field
                  label="Price (optional)"
                  placeholder="e.g. ₹2,500 or $30"
                  value={entry.price}
                  onChangeText={(price) => patch({ price })}
                  maxLength={50}
                />
                <View style={[s.row, { justifyContent: "space-between" }]}>
                  <Txt style={label}>Priority wish</Txt>
                  <Switch
                    accessibilityLabel="Priority wish"
                    value={entry.priority}
                    onValueChange={(priority) => patch({ priority })}
                    trackColor={{ true: c.green, false: c.line }}
                  />
                </View>
                <InlineOptions
                  label="Purchase status"
                  value={entry.bought ? "bought" : "wanted"}
                  onChange={(value) => patch({ bought: value === "bought" })}
                  options={[
                    { value: "wanted", label: "Want" },
                    { value: "bought", label: "Bought" },
                  ]}
                />
                <Field
                  label="Link (optional)"
                  placeholder="Paste a product or experience link"
                  value={entry.url}
                  onChangeText={(url) => patch({ url })}
                  autoCapitalize="none"
                  keyboardType="url"
                  maxLength={2000}
                />
              </View>
            )}
            {kind === "goal" && (
              <View style={panel}>
                <DateField
                  value={entry.due}
                  onChange={(due) => patch({ due })}
                  today={store.today}
                  label="Target date"
                />
                <View style={divider} />
                <View style={{ gap: 16 }}>
                  <View
                    style={[
                      s.row,
                      { justifyContent: "space-between", flexWrap: "wrap" },
                    ]}
                  >
                    <Txt style={label}>Progress</Txt>
                    <View style={s.row}>
                      <IconButton
                        label="Decrease progress"
                        icon={Minus}
                        onPress={() =>
                          patch({ progress: Math.max(0, entry.progress - 10) })
                        }
                      />
                      <Input
                        accessibilityLabel="Progress (%)"
                        keyboardType="number-pad"
                        maxLength={3}
                        value={String(entry.progress)}
                        onChangeText={(value) => {
                          if (/^\d{0,3}$/.test(value))
                            patch({ progress: Number(value) });
                        }}
                        style={{
                          width: 44,
                          minHeight: 44,
                          textAlign: "center",
                          fontSize: 16,
                          fontFamily: f.medium,
                          color: c.green,
                        }}
                      />
                      <Txt>%</Txt>
                      <IconButton
                        label="Increase progress"
                        icon={Plus}
                        onPress={() =>
                          patch({
                            progress: Math.min(100, entry.progress + 10),
                          })
                        }
                      />
                    </View>
                  </View>
                  <AnimatedProgress value={entry.progress / 100} />
                </View>
              </View>
            )}
            <View
              style={{ borderTopWidth: 1, borderColor: c.line, paddingTop: 6 }}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="More details"
                accessibilityState={{ expanded: details }}
                onPress={() => {
                  Keyboard.dismiss();
                  setDetails(!details);
                }}
                style={[
                  s.row,
                  { justifyContent: "space-between", minHeight: 46 },
                ]}
              >
                <Txt style={{ fontFamily: f.medium, fontSize: 13 }}>
                  {kind === "note" ? "Link & category" : "More details"}
                </Txt>
                <ChevronDown
                  size={16}
                  color={c.muted}
                  style={{
                    transform: [{ rotate: details ? "180deg" : "0deg" }],
                  }}
                />
              </Pressable>
              {details && (
                <Enter style={{ gap: 18, paddingTop: 10 }}>
                  {kind !== "wish" && (
                    <Field
                      label="Category"
                      value={entry.category}
                      onChangeText={(category) => patch({ category })}
                      maxLength={80}
                    />
                  )}
                  {kind !== "note" && (
                    <Field
                      label={
                        kind === "thing" ? "Notes & search keywords" : "Notes"
                      }
                      value={entry.note}
                      onChangeText={(note) => patch({ note })}
                      placeholder={
                        kind === "goal"
                          ? "Why does this matter to you?"
                          : "Anything else to remember…"
                      }
                      multiline
                      maxLength={10000}
                    />
                  )}
                  {kind === "note" && (
                    <Field
                      label="Link (optional)"
                      placeholder="https://…"
                      value={entry.url}
                      onChangeText={(url) => patch({ url })}
                      autoCapitalize="none"
                      keyboardType="url"
                      maxLength={2000}
                    />
                  )}
                </Enter>
              )}
            </View>
            {!!initial?.url && /^https?:\/\//i.test(initial.url) && (
              <Button
                small
                label="Open saved link"
                variant="ghost"
                icon={Link}
                onPress={() =>
                  void Linking.openURL(initial.url).catch(() =>
                    setError("Couldn’t open this link."),
                  )
                }
              />
            )}
            <DraftFooter
              status={status || "Changes stay here until you save"}
              disabled={busy}
              onDiscard={
                dirty
                  ? () => {
                      setBusy(true);
                      void clearDraft(draftKey)
                        .then(back)
                        .catch(() => {
                          setError("Couldn’t discard this draft. Try again.");
                          setBusy(false);
                        });
                    }
                  : undefined
              }
            />
            {initial &&
              (deleting ? (
                <Enter
                  style={{
                    gap: 12,
                    backgroundColor: c.peach,
                    borderRadius: 12,
                    padding: 16,
                  }}
                >
                  <Txt>
                    Delete this {config.name}? You can undo it briefly after
                    deleting.
                  </Txt>
                  <View style={s.row}>
                    <Button
                      small
                      label="Keep it"
                      variant="secondary"
                      onPress={() => setDeleting(false)}
                    />
                    <Button
                      small
                      label="Yes, delete"
                      variant="danger"
                      disabled={busy}
                      onPress={() => {
                        setBusy(true);
                        void clearDraft(draftKey)
                          .then(() => {
                            store.removeEntry(base.id);
                            back();
                          })
                          .catch(() => {
                            setError("Couldn’t delete this entry. Try again.");
                            setBusy(false);
                          });
                      }}
                    />
                  </View>
                </Enter>
              ) : (
                <Button
                  small
                  label={`Delete ${kind === "thing" ? "thing" : kind}`}
                  variant="danger"
                  icon={Trash2}
                  onPress={() => setDeleting(true)}
                />
              ))}
          </Enter>
        </ScrollView>
      )}
    </KeyboardAvoidingView>
  );
}
const panel = {
  backgroundColor: c.card,
  borderWidth: 1,
  borderColor: c.line,
  borderRadius: 14,
  padding: 18,
  gap: 16,
};
const divider = { height: 1, backgroundColor: c.line };
const label = { fontSize: 13, fontFamily: f.medium };
