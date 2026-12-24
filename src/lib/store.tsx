import { syncTaskReminders } from "./task-reminders";
import { syncTodayWidget } from "./widget-sync";
import { renameLocationPath } from "./locations";
import { recordMedication } from "./care";
import { applyReminders } from "./reminders";
import { waterCoverage } from "./notification-plan";
import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useContext,
  useEffect,
  useCallback,
  useRef,
  useState,
} from "react";
import { AppState as NativeAppState } from "react-native";
import {
  AppState,
  dayKey,
  Entry,
  seedState,
  Settings,
  stateSchema,
  toggleTask,
} from "./model";
import { canUndoEntries, entryChanges, EntryChange, undoEntries } from "./undo";

const KEY = "little-place:v1";
type Store = {
  data: AppState;
  ready: boolean;
  error: string;
  saving: boolean;
  today: string;
  saveEntry: (entry: Entry) => void;
  saveTimedEntry: (entry: Entry) => Promise<void>;
  removeEntry: (id: string) => void;
  toggle: (id: string) => void;
  reschedule: (ids: string[], due: string) => void;
  undoNotice: { message: string; changes: EntryChange[]; id: number } | null;
  undo: () => void;
  dismissUndo: () => void;
  updateSettings: (settings: Settings) => void;
  saveReminders: (
    patch: Partial<Settings> | ((settings: Settings) => Partial<Settings>),
  ) => Promise<string>;
  recordCare: (
    id: string,
    day: string,
    time: string,
    status: "taken" | "skipped",
  ) => void;
  waterAction: (action: "snooze" | "pause" | "resume") => Promise<void>;
  renameLocation: (from: string, to: string) => void;
  clearExamples: () => void;
  replace: (data: AppState) => void;
  retry: () => void;
};
const Context = createContext<Store | null>(null);
export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppState>(() => seedState());
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [reminderError, setReminderError] = useState("");
  const [reminderRetry, setReminderRetry] = useState(0);
  const [saving, setSaving] = useState(false);
  const [today, setToday] = useState(dayKey());
  const [retryCount, setRetryCount] = useState(0);
  const currentData = useRef(data);
  const [undoNotice, setUndoNotice] = useState<Store["undoNotice"]>(null);
  const noticeId = useRef(0);
  const commit = (next: AppState) => {
    currentData.current = next;
    setData(next);
  };
  const reminderQueue = useRef<Promise<unknown>>(Promise.resolve());
  const timedEntryQueue = useRef<Promise<unknown>>(Promise.resolve());
  const saveReminders = useCallback(
    (
      update: Partial<Settings> | ((settings: Settings) => Partial<Settings>),
    ) => {
      const operation = reminderQueue.current
        .catch(() => {})
        .then(async () => {
          const previous = currentData.current.settings;
          const patch =
            typeof update === "function" ? update(previous) : update;
          const next = { ...previous, ...patch };
          next.waterScheduledThrough = waterCoverage(next);
          const message = await applyReminders(next, previous);
          commit({
            ...currentData.current,
            settings: {
              ...currentData.current.settings,
              ...patch,
              waterScheduledThrough: next.waterScheduledThrough,
            },
          });
          return message;
        });
      reminderQueue.current = operation;
      return operation;
    },
    [],
  );
  const changeEntries = (
    change: (entries: Entry[]) => Entry[],
    message?: string,
  ) => {
    const state = currentData.current;
    const entries = change(state.entries);
    if (message) {
      const changes = entryChanges(state.entries, entries);
      if (changes.length)
        setUndoNotice({ message, changes, id: ++noticeId.current });
    } else if (undoNotice && !canUndoEntries(entries, undoNotice.changes)) {
      setUndoNotice(null);
    }
    commit({ ...state, entries });
  };
  useEffect(() => {
    if (!undoNotice) return;
    const timer = setTimeout(() => setUndoNotice(null), 10000);
    return () => clearTimeout(timer);
  }, [undoNotice]);
  const queue = useRef(Promise.resolve());
  const revision = useRef(0);
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        const stored = raw ? stateSchema.parse(JSON.parse(raw)) : seedState();
        if (active) {
          currentData.current = stored;
          setData(stored);
          setError("");
          setReady(true);
        }
      })
      .catch(() => {
        if (active)
          setError(
            "Your saved space could not be opened. Your existing data has not been replaced. Please try again.",
          );
      });
    return () => {
      active = false;
    };
  }, [retryCount]);
  useEffect(() => {
    if (ready)
      void syncTodayWidget(data.entries).catch(() =>
        setError(
          "Your tasks are saved, but the home-screen widget could not refresh.",
        ),
      );
  }, [data.entries, ready, today]);
  useEffect(() => {
    if (!ready) return;
    const current = ++revision.current;
    queue.current = queue.current
      .catch(() => {})
      .then(async () => {
        setSaving(true);
        await AsyncStorage.setItem(KEY, JSON.stringify(data));
        if (current === revision.current) {
          setError("");
          setSaving(false);
        }
      })
      .catch(() => {
        setError(
          "Changes could not be saved on this device. Export a backup before closing, or retry saving.",
        );
        setSaving(false);
      });
  }, [data, ready]);
  useEffect(() => {
    const update = () => setToday(dayKey());
    const timer = setInterval(update, 30000);
    const sub = NativeAppState.addEventListener("change", (state) => {
      if (state === "active") update();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);
  useEffect(() => {
    if (!ready) return;
    let active = true;
    const refresh = async () => {
      const previous = currentData.current.settings;
      if (!previous.water.enabled) return;
      try {
        const { reminderDeviceStatus } = await import("./reminders");
        const device = await reminderDeviceStatus();
        if (!device?.notifications) return;
        await saveReminders({});
      } catch (e) {
        if (active)
          setError(
            e instanceof Error
              ? e.message
              : "Couldn’t refresh water reminders.",
          );
      }
    };
    void refresh();
    const listener = NativeAppState.addEventListener("change", (state) => {
      if (state === "active") void refresh();
    });
    return () => {
      active = false;
      listener.remove();
    };
  }, [ready, saveReminders]);
  useEffect(() => {
    if (!ready) return;
    const refresh = () => {
      void syncTaskReminders(currentData.current.entries)
        .then(() => setReminderError(""))
        .catch((e) =>
          setReminderError(
            e instanceof Error
              ? e.message
              : "Task reminders could not be refreshed.",
          ),
        );
    };
    refresh();
    const listener = NativeAppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    return () => listener.remove();
  }, [data.entries, ready, reminderRetry]);
  return (
    <Context.Provider
      value={{
        data,
        ready,
        error: error || reminderError,
        saving,
        today,
        undoNotice,
        dismissUndo: () => setUndoNotice(null),
        undo: () => {
          if (!undoNotice) return;
          changeEntries((entries) => undoEntries(entries, undoNotice.changes));
          setUndoNotice(null);
        },
        saveEntry: (entry) => {
          const before = currentData.current.entries.find(
            (e) => e.id === entry.id,
          );
          const message =
            before && entry.kind === "wish" && before.bought !== entry.bought
              ? entry.bought
                ? "Marked as bought."
                : "Moved back to your wishlist."
              : undefined;
          changeEntries(
            (entries) =>
              entries.some((e) => e.id === entry.id)
                ? entries.map((e) => (e.id === entry.id ? entry : e))
                : [entry, ...entries],
            message,
          );
          if (entry.kind === "thing" && entry.location.trim()) {
            const state = currentData.current;
            commit({
              ...state,
              recentLocations: [
                entry.location.trim(),
                ...state.recentLocations.filter(
                  (p) => p !== entry.location.trim(),
                ),
              ].slice(0, 12),
            });
          }
        },
        saveTimedEntry: (entry) => {
          const operation = timedEntryQueue.current
            .catch(() => {})
            .then(async () => {
              const next = [
                entry,
                ...currentData.current.entries.filter((e) => e.id !== entry.id),
              ];
              try {
                await syncTaskReminders(next, true);
              } catch (error) {
                await syncTaskReminders(currentData.current.entries).catch(
                  () => {},
                );
                throw error;
              }
              setReminderError("");
              changeEntries((entries) => [
                entry,
                ...entries.filter((e) => e.id !== entry.id),
              ]);
            });
          timedEntryQueue.current = operation;
          return operation;
        },
        removeEntry: (id) =>
          changeEntries(
            (entries) => entries.filter((e) => e.id !== id),
            "Entry deleted.",
          ),
        toggle: (id) => {
          const task = currentData.current.entries.find((e) => e.id === id);
          changeEntries(
            (entries) => toggleTask(entries, id, dayKey()),
            task?.done ? "Task marked to do." : "Task completed.",
          );
        },
        reschedule: (ids, due) =>
          changeEntries(
            (entries) =>
              entries.map((e) =>
                ids.includes(e.id) && e.kind === "task" && !e.done
                  ? {
                      ...e,
                      due,
                      sample: false,
                      updatedAt: new Date().toISOString(),
                    }
                  : e,
              ),
            "Tasks rescheduled.",
          ),
        saveReminders,
        recordCare: (id, day, time, status) => {
          const state = currentData.current;
          commit({
            ...state,
            settings: recordMedication(state.settings, id, day, time, status),
          });
        },
        waterAction: async (action) => {
          const patch =
            action === "pause"
              ? { waterPausedDay: dayKey(), waterSnoozedUntil: "" }
              : action === "resume"
                ? { waterPausedDay: "", waterSnoozedUntil: "" }
                : {
                    waterSnoozedUntil: new Date(
                      Date.now() + 10 * 60 * 1000,
                    ).toISOString(),
                  };
          await saveReminders(patch);
        },
        renameLocation: (from, to) => {
          const state = currentData.current;
          commit({
            ...state,
            entries: state.entries.map((e) =>
              e.kind === "thing" &&
              renameLocationPath(e.location, from, to) !== e.location
                ? {
                    ...e,
                    location: renameLocationPath(e.location, from, to),
                    updatedAt: new Date().toISOString(),
                  }
                : e,
            ),
            recentLocations: [
              ...new Set(
                state.recentLocations.map((p) =>
                  renameLocationPath(p, from, to),
                ),
              ),
            ],
          });
        },
        updateSettings: (settings) =>
          commit({
            ...currentData.current,
            settings: {
              ...settings,
              careHistory: currentData.current.settings.careHistory,
            },
          }),
        clearExamples: () =>
          changeEntries((entries) => entries.filter((e) => !e.sample)),
        replace: (value) => {
          commit(stateSchema.parse(value));
          setUndoNotice(null);
        },
        retry: () => {
          setReminderRetry((n) => n + 1);
          if (ready) setData((s) => ({ ...s }));
          else setRetryCount((n) => n + 1);
        },
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useStore() {
  const value = useContext(Context);
  if (!value) throw new Error("StoreProvider is missing");
  return value;
}
