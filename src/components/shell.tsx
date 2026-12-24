import { PsyduckMascot } from "./psyduck-mascot";
import { reminderAction } from "../lib/care";
import {
  Fragment,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useEffectEvent,
  useState,
} from "react";
import {
  ActivityIndicator,
  Animated,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { usePathname, router, Slot } from "expo-router";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import {
  Archive,
  SavedIcon,
  Check,
  CircleHelp,
  Leaf,
  LockKeyhole,
  Plus,
  Settings2,
  PlansIcon,
  TodayIcon,
  X,
} from "./icons";
import { colors as c, fonts as f } from "../theme";
import { Entry, Kind } from "../lib/model";
import { useStore } from "../lib/store";
import { listenForReminder } from "../lib/reminders";
import { ReviewDialog } from "./dialogs";
import { Enter, usePressMotion } from "./motion";
import { SearchDialog } from "./search";
import { Button, Heading, IconButton, Sheet, Txt } from "./ui";

const nav = [
  { path: "/", label: "Today", icon: TodayIcon, detail: "A little focus" },
  {
    path: "/things",
    label: "My things",
    icon: Archive,
    detail: "Everything in its place",
  },
  { path: "/saved", label: "Saved", icon: SavedIcon, detail: "Keep a thought" },
  {
    path: "/plans",
    label: "Plans & goals",
    icon: PlansIcon,
    detail: "Room to grow",
  },
] as const;
type UI = {
  setAddKind: (kind: Kind) => void;
  add: (kind?: Kind, due?: string) => void;
  edit: (entry: Entry) => void;
  settings: () => void;
  search: () => void;
  review: (mode: "checkin" | "review") => void;
  notify: (message: string) => void;
};
const Context = createContext<UI | null>(null);
export function useUI() {
  const ui = useContext(Context);
  if (!ui) throw new Error("Shell missing");
  return ui;
}

export function Shell() {
  const store = useStore();
  const addMotion = usePressMotion();
  const insets = useSafeAreaInsets();
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow",
      () => setKeyboardOpen(true),
    );
    const hide = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide",
      () => setKeyboardOpen(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  const { width } = useWindowDimensions();
  const desktop = width >= 1000;
  const path = usePathname();
  const [addKind, setKind] = useState<{ path: string; kind: Kind } | null>(
    null,
  );
  const setAddKind = useCallback(
    (kind: Kind) => setKind({ path, kind }),
    [path],
  );
  const defaultKind =
    addKind?.path === path
      ? addKind.kind
      : path === "/things"
        ? "thing"
        : path === "/saved"
          ? "note"
          : path === "/plans"
            ? "goal"
            : "task";
  const [search, setSearch] = useState(false);
  const [review, setReview] = useState<"checkin" | "review" | null>(null);
  const [help, setHelp] = useState(false);
  const [message, setMessage] = useState("");
  const notify = useCallback((value: string) => setMessage(value), []);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 6500);
    return () => clearTimeout(timer);
  }, [message]);
  const onReminder = useEffectEvent(
    (response: import("../lib/reminders").ReminderResponse) => {
      const { kind } = response;
      const action = reminderAction(response.action);
      if (kind === "medication" && (action === "taken" || action === "skipped"))
        store.recordCare(
          response.medicationId,
          response.day,
          response.time,
          action,
        );
      if (kind === "water" && (action === "pause" || action === "snooze"))
        void store
          .waterAction(action)
          .then(() =>
            notify(
              action === "pause"
                ? "Water reminders paused for today."
                : "Water reminder snoozed for 10 minutes.",
            ),
          )
          .catch((e) => notify(e.message));
      if (kind === "task") {
        setReview(null);
        router.push({ pathname: "/editor", params: { id: response.entryId } });
      } else if (kind === "cycle") {
        setReview(null);
        router.navigate("/my-cycle");
      } else if (kind === "medication" || kind === "water") {
        setReview(null);
        router.navigate("/health-reminders");
      } else setReview(kind);
    },
  );
  useEffect(() => {
    if (!store.ready) return;
    return listenForReminder((response) => onReminder(response));
  }, [store.ready]);
  useEffect(() => {
    const pref = store.data.settings;
    if (
      ![
        "/settings",
        "/editor",
        "/move-item",
        "/weekly-review",
        "/health-reminders",
        "/medicine-reminder",
        "/water-reminder",
        "/handle-share",
        "/locations",
        "/care-history",
        "/widget-setup",
        "/my-cycle",
        "/profile-settings",
        "/daily-reminders",
        "/data-settings",
        "/chat",
        "/ai-settings",
      ].includes(path) &&
      store.ready &&
      pref.checkin === "open" &&
      pref.lastCheckin !== store.today &&
      pref.days.includes(new Date().getDay() + 1)
    ) {
      const timer = setTimeout(() => {
        setReview("checkin");
        store.updateSettings({ ...pref, lastCheckin: store.today });
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [store.ready, store.today, store.data.settings, store, path]);
  const isSettings = path === "/settings";
  const isEditor = [
    "/editor",
    "/move-item",
    "/weekly-review",
    "/health-reminders",
    "/medicine-reminder",
    "/water-reminder",
    "/handle-share",
    "/locations",
    "/care-history",
    "/widget-setup",
    "/my-cycle",
    "/profile-settings",
    "/daily-reminders",
    "/data-settings",
    "/chat",
    "/ai-settings",
  ].includes(path);
  const ui: UI = {
    setAddKind,
    add: (kind = defaultKind, due) =>
      router.push({
        pathname: "/editor",
        params: { kind, ...(due ? { due } : {}), from: path },
      }),
    edit: (entry) =>
      router.push({
        pathname: "/editor",
        params: { id: entry.id, from: path },
      }),
    settings: () => router.navigate("/settings"),
    search: () => setSearch(true),
    review: setReview,
    notify,
  };
  const openTasks = store.data.entries.filter(
    (e) => e.kind === "task" && !e.done && (!e.due || e.due <= store.today),
  ).length;
  if (!store.ready)
    return (
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: c.paper,
          justifyContent: "center",
          alignItems: "center",
          gap: 18,
          padding: 25,
        }}
      >
        <Leaf color={c.green} size={38} />
        <Heading>Psyduck</Heading>
        {store.error ? (
          <>
            <Txt style={{ textAlign: "center" }}>{store.error}</Txt>
            <Button label="Try again" onPress={store.retry} />
          </>
        ) : (
          <ActivityIndicator color={c.green} />
        )}
      </SafeAreaView>
    );
  return (
    <Context.Provider value={ui}>
      <SafeAreaView style={styles.root} edges={["top", "left", "right"]}>
        <View style={{ flex: 1, flexDirection: "row" }}>
          {desktop && !isEditor && (
            <View style={styles.sidebar}>
              <View
                style={{
                  paddingHorizontal: 12,
                  paddingTop: 8,
                  paddingBottom: 30,
                  gap: 5,
                }}
              >
                <Txt style={{ fontFamily: f.serif, fontSize: 24 }}>
                  Your space
                </Txt>
                <Txt style={{ fontSize: 12, color: c.muted }}>
                  Personal organizer
                </Txt>
              </View>
              <Button
                label="Add something"
                icon={Plus}
                onPress={() => ui.add()}
              />
              <Button
                label="Psyduck chat"
                variant="secondary"
                onPress={() => router.push("/chat")}
              />
              <Txt style={[styles.navLabel, { marginTop: 30 }]}>WORKSPACE</Txt>
              <View style={{ gap: 7 }}>
                {nav.map((item) => (
                  <Pressable
                    accessibilityRole="tab"
                    accessibilityState={{ selected: path === item.path }}
                    aria-selected={path === item.path}
                    key={item.path}
                    onPress={() => router.navigate(item.path)}
                    style={({
                      hovered = false,
                    }: {
                      hovered?: boolean;
                      pressed: boolean;
                    }) => [
                      styles.navItem,
                      {
                        backgroundColor:
                          path === item.path
                            ? c.yellow
                            : hovered
                              ? c.inset
                              : "transparent",
                      },
                    ]}
                  >
                    <item.icon
                      size={20}
                      color={path === item.path ? c.accentInk : c.muted}
                    />
                    <Txt
                      style={{
                        flex: 1,
                        fontFamily: path === item.path ? f.bold : f.body,
                        color: path === item.path ? c.accentInk : c.muted,
                        fontSize: 13,
                      }}
                    >
                      {item.label}
                    </Txt>
                    {item.path === "/" && openTasks > 0 && (
                      <View style={styles.count}>
                        <Txt style={{ color: c.green, fontSize: 10 }}>
                          {openTasks}
                        </Txt>
                      </View>
                    )}
                  </Pressable>
                ))}
              </View>
              <View style={{ flex: 1 }} />
              <Pressable
                accessibilityRole="button"
                onPress={ui.settings}
                accessibilityState={{ selected: isSettings }}
                style={[
                  styles.navItem,
                  isSettings && { backgroundColor: c.sage },
                ]}
              >
                <Settings2 size={18} color={c.muted} />
                <Txt style={{ fontSize: 12, color: c.muted }}>Settings</Txt>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => setHelp(true)}
                style={styles.navItem}
              >
                <CircleHelp size={18} color={c.muted} />
                <Txt style={{ fontSize: 12, color: c.muted }}>Quick guide</Txt>
              </Pressable>
              <View style={styles.profile}>
                <View style={styles.avatar}>
                  <Txt
                    style={{
                      color: c.green,
                      fontFamily: f.serif,
                      fontSize: 18,
                    }}
                  >
                    {store.data.settings.name
                      ? store.data.settings.name[0].toUpperCase()
                      : "y"}
                  </Txt>
                </View>
                <View style={{ flex: 1 }}>
                  <Txt style={{ fontSize: 12, fontFamily: f.medium }}>
                    {store.data.settings.name || "Personal space"}
                  </Txt>
                  <Txt style={{ fontSize: 10, color: c.muted }}>
                    Personal · on this device
                  </Txt>
                </View>
                <LockKeyhole size={13} color={c.muted} />
              </View>
            </View>
          )}
          <View style={{ flex: 1, minWidth: 0 }}>
            {!!store.error && (
              <View style={{ backgroundColor: c.peach, padding: 12, gap: 6 }}>
                <Txt
                  accessibilityRole="alert"
                  style={{ color: c.danger, fontSize: 12 }}
                >
                  {store.error}
                </Txt>
                <Button
                  label="Retry saving"
                  variant="secondary"
                  small
                  onPress={store.retry}
                />
              </View>
            )}
            <View style={{ flex: 1, minHeight: 0 }}>
              <Slot />
            </View>
            {!desktop && !isSettings && !isEditor && !keyboardOpen && (
              <>
                <Pressable
                  accessibilityLabel="Add something"
                  accessibilityRole="button"
                  onPress={() => ui.add()}
                  onPressIn={addMotion.onPressIn}
                  onPressOut={addMotion.onPressOut}
                  accessibilityHint={`Create a new ${defaultKind === "thing" ? "item" : defaultKind}`}
                  style={{
                    position: "absolute",
                    bottom: 86 + insets.bottom,
                    right: 20,
                  }}
                >
                  <Animated.View style={[styles.fab, addMotion.style]}>
                    <Plus color={c.accentInk} size={20} />
                    <Txt
                      style={{
                        fontFamily: f.medium,
                        color: c.accentInk,
                        fontSize: 13,
                      }}
                    >
                      Add {defaultKind === "thing" ? "item" : defaultKind}
                    </Txt>
                  </Animated.View>
                </Pressable>
                <SafeAreaView
                  edges={["bottom"]}
                  pointerEvents="box-none"
                  style={{ marginTop: -28, backgroundColor: "transparent" }}
                >
                  <View
                    pointerEvents="none"
                    style={{
                      position: "absolute",
                      top: 28,
                      bottom: 0,
                      left: 0,
                      right: 0,
                      backgroundColor: c.card,
                      borderTopWidth: 1,
                      borderColor: c.line,
                    }}
                  />
                  <View
                    pointerEvents="box-none"
                    style={{ flexDirection: "row", minHeight: 94 }}
                  >
                    {nav.map((item, index) => (
                      <Fragment key={item.path}>
                        {index === 2 && (
                          <View
                            pointerEvents="box-none"
                            style={{ width: 64, alignItems: "center" }}
                          >
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel="Open Psyduck chat"
                              onPress={() => router.push("/chat")}
                              style={({ pressed }) => ({
                                position: "absolute",
                                top: 0,
                                width: 58,
                                height: 58,
                                borderRadius: 29,
                                backgroundColor: c.yellow,
                                borderWidth: 3,
                                borderColor: c.paper,
                                alignItems: "center",
                                justifyContent: "center",
                                opacity: pressed ? 0.7 : 1,
                                boxShadow: "0px 2px 8px #79601F20",
                              })}
                            >
                              <PsyduckMascot size={46} />
                            </Pressable>
                            <Txt
                              style={{
                                marginTop: 65,
                                fontSize: 10,
                                color: c.green,
                              }}
                            >
                              Chat
                            </Txt>
                          </View>
                        )}
                        <Pressable
                          accessibilityRole="tab"
                          accessibilityState={{ selected: path === item.path }}
                          aria-selected={path === item.path}
                          key={item.path}
                          onPress={() => router.navigate(item.path)}
                          style={[styles.bottomItem, { marginTop: 28 }]}
                        >
                          <View
                            style={{
                              width: 50,
                              height: 30,
                              borderRadius: 15,
                              alignItems: "center",
                              justifyContent: "center",
                              backgroundColor:
                                path === item.path ? c.yellow : "transparent",
                            }}
                          >
                            <item.icon
                              size={23}
                              color={path === item.path ? c.accentInk : c.muted}
                            />
                          </View>
                          <Txt
                            style={{
                              fontSize: 11,
                              color: path === item.path ? c.accentInk : c.muted,
                              fontFamily: path === item.path ? f.bold : f.body,
                            }}
                          >
                            {item.label === "Plans & goals"
                              ? "Plans"
                              : item.label}
                          </Txt>
                        </Pressable>
                      </Fragment>
                    ))}
                  </View>
                </SafeAreaView>
              </>
            )}
          </View>
        </View>
        {(!!message || !!store.undoNotice) && (
          <Enter
            key={store.undoNotice?.id ?? message}
            accessibilityRole="alert"
            style={[
              styles.toast,
              { bottom: desktop || keyboardOpen ? 24 : 94 + insets.bottom },
            ]}
          >
            <Check color={c.green} size={18} />
            <Txt style={{ flex: 1, fontSize: 12 }}>
              {store.undoNotice?.message || message}
            </Txt>
            {!!store.undoNotice && (
              <Button
                label="Undo"
                small
                variant="ghost"
                onPress={() => {
                  store.undo();
                  setMessage("");
                }}
              />
            )}
            <IconButton
              label="Dismiss message"
              icon={X}
              onPress={() => {
                setMessage("");
                store.dismissUndo();
              }}
            />
          </Enter>
        )}
        {search && (
          <SearchDialog close={() => setSearch(false)} edit={ui.edit} />
        )}
        {review && (
          <ReviewDialog
            mode={review}
            close={() => setReview(null)}
            edit={ui.edit}
          />
        )}
        {help && (
          <Sheet title="Quick guide" onClose={() => setHelp(false)}>
            <Txt>
              Use Today for tasks, My things for locations, Saved for notes and
              wishlists, and Plans for your week and goals.
            </Txt>
            <Txt>
              Tap + to add an entry. Tap any entry to edit it. Search works
              across your whole space.
            </Txt>
            <Txt>
              Settings holds your reminders and backups. Sharing and cloud sync
              are coming later.
            </Txt>
            <Button label="Got it" onPress={() => setHelp(false)} />
          </Sheet>
        )}
      </SafeAreaView>
    </Context.Provider>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.paper },
  sidebar: {
    width: 220,
    paddingTop: 29,
    paddingHorizontal: 19,
    paddingBottom: 18,
    borderRightWidth: 1,
    borderColor: c.line,
    backgroundColor: "#FAF3E4",
  },
  navLabel: {
    color: c.muted,
    fontSize: 9,
    letterSpacing: 1.6,
    paddingHorizontal: 16,
    marginBottom: 15,
    fontFamily: f.medium,
  },
  navItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    minHeight: 47,
    paddingHorizontal: 15,
    borderRadius: 9,
  },
  count: {
    backgroundColor: c.accent,
    width: 23,
    height: 21,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  profile: {
    borderTopWidth: 1,
    borderColor: c.line,
    paddingTop: 20,
    marginTop: 17,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: c.yellow,
    alignItems: "center",
    justifyContent: "center",
  },
  fab: {
    minHeight: 48,
    paddingHorizontal: 12,
    flexDirection: "row",
    gap: 8,
    borderRadius: 14,
    backgroundColor: c.accent,
    borderWidth: 1,
    borderColor: c.accentBorder,
    justifyContent: "center",
    alignItems: "center",
    boxShadow: "0px 4px 12px #79601F24",
  },
  bottom: { backgroundColor: c.card, borderTopWidth: 1, borderColor: c.line },
  bottomItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    minHeight: 66,
  },
  toast: {
    position: "absolute",
    alignSelf: "center",
    width: "90%",
    maxWidth: 550,
    borderRadius: 12,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.sageMid,
    paddingLeft: 16,
    paddingVertical: 5,
    paddingRight: 4,
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
    boxShadow: "0px 6px 30px #24342B15",
  },
});
