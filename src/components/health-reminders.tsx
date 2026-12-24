import { DraftFooter } from "./draft-footer";
import { UpNext } from "./up-next";
import { useEffect, useState } from "react";
import {
  AppState,
  Linking,
  Platform,
  Pressable,
  Switch,
  View,
  useWindowDimensions,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import {
  MedicationReminder,
  medicationSchema,
  newId,
  Settings,
  waterSchema,
} from "../lib/model";
import { TimeField, useTimeLabel } from "./time-field";
import { useFormDraft } from "../lib/form-draft";
import { z } from "zod";
import { waterTimes } from "../lib/notification-plan";
import { reminderDeviceStatus, sendTestReminder } from "../lib/reminders";
import { useStore } from "../lib/store";
import { colors as c, fonts as f } from "../theme";
import {
  Bell,
  Check,
  ChevronDown,
  ChevronRight,
  Droplets,
  Pill,
  Plus,
  Trash2,
  X,
} from "./icons";
import { Button, Empty, Field, Heading, IconButton, s, Tag, Txt } from "./ui";
import { Workflow } from "./workflows";
import { InlineOptions } from "./filters";
import { useUI } from "./shell";

const days = [
  [2, "Mon"],
  [3, "Tue"],
  [4, "Wed"],
  [5, "Thu"],
  [6, "Fri"],
  [7, "Sat"],
  [1, "Sun"],
] as const;
const dayLabel = (selected: number[]) =>
  selected.length === 7
    ? "Every day"
    : days
        .filter(([day]) => selected.includes(day))
        .map(([, name]) => name)
        .join(" · ");
function back() {
  if (router.canGoBack()) router.back();
  else router.replace("/health-reminders");
}
function useReminderSave() {
  const store = useStore();
  const ui = useUI();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const save = async (patch: Partial<Settings>, leave = false) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const message = await store.saveReminders(patch);
      if (leave) back();
      ui.notify(message);
      return true;
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Couldn’t save reminders. Try again.",
      );
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, setError, save };
}
function Days({
  value,
  onChange,
}: {
  value: number[];
  onChange: (days: number[]) => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const wrap = width < 380 || fontScale > 1.2;
  return (
    <View style={{ gap: 10 }}>
      <Txt style={{ fontFamily: f.medium, fontSize: 13 }}>Repeat on</Txt>
      <View style={{ flexDirection: "row", gap: 4, flexWrap: "wrap" }}>
        {days.map(([day, name]) => (
          <Pressable
            key={day}
            accessibilityRole="button"
            accessibilityLabel={name}
            accessibilityState={{ selected: value.includes(day) }}
            aria-selected={value.includes(day)}
            onPress={() =>
              onChange(
                value.includes(day)
                  ? value.filter((d) => d !== day)
                  : [...value, day].sort(),
              )
            }
            style={{
              flexGrow: 1,
              flexBasis: wrap ? "22%" : 0,
              minWidth: 44,
              minHeight: 44,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 9,
              backgroundColor: value.includes(day) ? c.green : c.sage,
            }}
          >
            <Txt
              style={{
                fontSize: 12,
                color: value.includes(day) ? c.white : c.green,
              }}
            >
              {name}
            </Txt>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
function Enabled({
  value,
  onChange,
  label = "Enable reminder",
}: {
  value: boolean;
  onChange: (value: boolean) => void;
  label?: string;
}) {
  return (
    <View style={[s.row, { justifyContent: "space-between" }]}>
      <Txt style={{ fontFamily: f.medium, flex: 1 }}>{label}</Txt>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: c.green, false: c.line }}
      />
    </View>
  );
}
function PlatformNote() {
  return (
    <View style={[s.row, { alignItems: "flex-start", gap: 10 }]}>
      <Bell size={17} color={c.muted} />
      <Txt style={{ flex: 1, fontSize: 12, lineHeight: 19, color: c.muted }}>
        {Platform.OS === "web"
          ? "Reminders are saved here. To receive alerts, use the installed Android or iPhone app."
          : "Reminders use your phone’s local time and notification sound settings. Focus, silent mode, or battery settings can affect alerts."}
      </Txt>
    </View>
  );
}
function ErrorText({ children }: { children: string }) {
  return children ? (
    <Txt accessibilityRole="alert" style={{ color: c.danger, fontSize: 13 }}>
      {children}
    </Txt>
  ) : null;
}

export function HealthRemindersScreen() {
  const store = useStore();
  const ui = useUI();
  const { busy, error, setError, save } = useReminderSave();
  const [deleting, setDeleting] = useState("");
  const [testing, setTesting] = useState(false);
  const [deliveryDetails, setDeliveryDetails] = useState(false);
  const [device, setDevice] = useState<Awaited<
    ReturnType<typeof reminderDeviceStatus>
  > | null>(null);
  useEffect(() => {
    let active = true;
    const update = () => {
      void reminderDeviceStatus()
        .then((status) => {
          if (active) setDevice(status);
        })
        .catch(() => {});
    };
    update();
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") update();
    });
    return () => {
      active = false;
      listener.remove();
    };
  }, []);
  const formatTime = useTimeLabel();
  const { medications, water } = store.data.settings;
  const { width, fontScale } = useWindowDimensions();
  const twoColumns = width >= 820 && fontScale < 1.3;
  return (
    <Workflow
      title="Medication & water"
      maxWidth={1000}
      back={() => {
        if (!busy) {
          if (router.canGoBack()) router.back();
          else router.replace("/");
        }
      }}
    >
      <View style={{ gap: 8 }}>
        <Heading size={24}>Your reminders</Heading>
        <Txt style={{ color: c.muted }}>
          Medication times and water breaks, in one place.
        </Txt>
      </View>

      <ErrorText>{error}</ErrorText>
      <View
        testID="reminder-setup"
        style={{
          flexDirection: twoColumns ? "row" : "column",
          gap: 16,
          alignItems: twoColumns ? "stretch" : "flex-start",
        }}
      >
        <View
          style={[
            s.card,
            {
              width: twoColumns ? undefined : "100%",
              flex: twoColumns ? 1 : undefined,
              minWidth: 0,
              padding: 16,
              gap: 12,
            },
          ]}
        >
          <View
            style={[
              s.row,
              { justifyContent: "space-between", flexWrap: "wrap" },
            ]}
          >
            <View style={s.row}>
              <Pill size={22} color={c.green} />
              <Heading size={19}>Medication</Heading>
            </View>
            <Tag
              label={
                medications.length ? `${medications.length} saved` : "Not set"
              }
            />
          </View>
          {!medications.length && (
            <View style={{ gap: 8, flex: 1 }}>
              <Txt style={{ fontFamily: f.medium }}>
                Keep track of each dose
              </Txt>
              <Txt style={{ color: c.muted, fontSize: 13, lineHeight: 21 }}>
                Add a medicine and its times, or group medicines taken together.
              </Txt>
            </View>
          )}
          {medications.map((med) => (
            <View
              key={med.id}
              testID="medication-card"
              style={{
                paddingTop: 16,
                borderTopWidth: 1,
                borderColor: c.line,
                gap: 10,
              }}
            >
              <View style={[s.row, { justifyContent: "space-between" }]}>
                <Txt style={{ flex: 1, fontFamily: f.medium, fontSize: 16 }}>
                  {med.name}
                </Txt>
                <Tag
                  label={med.enabled ? "On" : "Paused"}
                  tone={med.enabled ? "sage" : "yellow"}
                />
              </View>
              {!!med.medicines && (
                <Txt style={{ fontSize: 13, color: c.muted }}>
                  {med.medicines}
                </Txt>
              )}
              <Txt style={{ color: c.green }}>
                {[...med.times].sort().map(formatTime).join(" · ")}
              </Txt>
              <Txt style={{ fontSize: 12, color: c.muted }}>
                {dayLabel(med.days)}
              </Txt>
              <View
                style={[
                  s.row,
                  { justifyContent: "space-between", flexWrap: "wrap" },
                ]}
              >
                <Button
                  label="Edit times"
                  small
                  variant="ghost"
                  disabled={busy}
                  onPress={() =>
                    router.push({
                      pathname: "/medicine-reminder",
                      params: { id: med.id },
                    })
                  }
                />
                <Button
                  label={med.enabled ? "Pause" : "Enable"}
                  small
                  variant="ghost"
                  disabled={busy}
                  onPress={() =>
                    void save({
                      medications: medications.map((m) =>
                        m.id === med.id ? { ...m, enabled: !m.enabled } : m,
                      ),
                    })
                  }
                />
                <IconButton
                  label={`Remove ${med.name}`}
                  icon={Trash2}
                  onPress={() => {
                    if (!busy) setDeleting(med.id);
                  }}
                />
              </View>
              {deleting === med.id && (
                <View style={{ gap: 10 }}>
                  <Txt style={{ fontSize: 13 }}>
                    Remove this reminder and cancel its notifications?
                  </Txt>
                  <View style={s.wrap}>
                    <Button
                      label="Keep reminder"
                      small
                      variant="secondary"
                      disabled={busy}
                      onPress={() => setDeleting("")}
                    />
                    <Button
                      label="Remove reminder"
                      small
                      variant="danger"
                      disabled={busy}
                      onPress={() =>
                        void save({
                          medications: medications.filter(
                            (m) => m.id !== med.id,
                          ),
                        })
                      }
                    />
                  </View>
                </View>
              )}
            </View>
          ))}
          <View style={{ alignSelf: "flex-start" }}>
            <Button
              label="Add medicine"
              small
              variant={medications.length ? "secondary" : "primary"}
              icon={Plus}
              disabled={busy || medications.length >= 20}
              onPress={() => router.push("/medicine-reminder")}
            />
          </View>
        </View>
        <View
          style={[
            s.card,
            {
              width: twoColumns ? undefined : "100%",
              flex: twoColumns ? 1 : undefined,
              minWidth: 0,
              padding: 16,
              gap: 12,
              backgroundColor: "#F0F3E9",
            },
          ]}
        >
          <View style={[s.row, { justifyContent: "space-between" }]}>
            <View style={s.row}>
              <Droplets size={22} color={c.green} />
              <Heading size={19}>Water</Heading>
            </View>
            <Tag label={water.enabled ? "On" : "Off"} />
          </View>
          <View style={{ flex: 1, gap: 8 }}>
            <Txt style={{ fontFamily: f.medium }}>
              {water.enabled
                ? "Your water schedule"
                : "Make time for a water break"}
            </Txt>
            <Txt style={{ fontSize: 13, color: c.muted, lineHeight: 21 }}>
              {water.enabled
                ? `Every ${water.interval} minutes, ${formatTime(water.start)}–${formatTime(water.end)}. ${dayLabel(water.days)}.`
                : "Choose an interval and the hours you want reminders."}
            </Txt>
          </View>
          <View style={{ alignSelf: "flex-start" }}>
            <Button
              label="Set water reminders"
              small
              variant={water.enabled ? "secondary" : "primary"}
              disabled={busy}
              onPress={() => router.push("/water-reminder")}
            />
          </View>
        </View>
      </View>
      <UpNext careOnly />
      <View testID="notification-delivery" style={[s.card, { gap: 10 }]}>
        <View style={s.row}>
          <View
            style={{ backgroundColor: c.yellow, borderRadius: 10, padding: 9 }}
          >
            <Bell size={18} color={c.green} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt style={{ fontFamily: f.medium, fontSize: 15 }}>
              Notifications
            </Txt>
            <Txt style={{ fontSize: 12, color: c.muted }}>
              {Platform.OS === "web"
                ? "Available in the phone app"
                : device
                  ? device.notifications
                    ? "Allowed on this phone"
                    : "Off on this phone"
                  : "Checking phone settings…"}
            </Txt>
          </View>
        </View>
        {device && (
          <View style={{ gap: 8 }}>
            <Txt style={{ fontSize: 12, color: c.muted }}>
              {Platform.OS === "android" && !device.exact
                ? "Allow Alarms & reminders in phone settings for medication times."
                : !device.notifications
                  ? "Allow notifications in phone settings to receive reminders."
                  : "Alerts follow your phone’s sound settings."}
            </Txt>
            <Button
              label="Phone settings"
              accessibilityLabel="Phone notification settings"
              small
              variant="secondary"
              onPress={() => {
                void Linking.openSettings().catch(() =>
                  setError("Open your phone settings to allow notifications."),
                );
              }}
            />
          </View>
        )}

        {Platform.OS !== "web" && (
          <View style={{ alignSelf: "flex-start" }}>
            <Button
              label={testing ? "Scheduling…" : "Test notification"}
              accessibilityLabel="Send test notification"
              icon={Bell}
              variant="ghost"
              disabled={testing || busy}
              onPress={() => {
                setTesting(true);
                setError("");
                void sendTestReminder()
                  .then(ui.notify)
                  .then(async () => setDevice(await reminderDeviceStatus()))
                  .catch((e) =>
                    setError(
                      e instanceof Error
                        ? e.message
                        : "Couldn’t send the test.",
                    ),
                  )
                  .finally(() => setTesting(false));
              }}
            />
          </View>
        )}
        {Platform.OS !== "web" && (
          <Txt style={{ fontSize: 12, color: c.muted }}>
            The test should arrive in 5 seconds.
          </Txt>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Notification details"
          accessibilityState={{ expanded: deliveryDetails }}
          onPress={() => setDeliveryDetails(!deliveryDetails)}
          style={[
            s.row,
            {
              minHeight: 44,
              borderTopWidth: 1,
              borderColor: c.line,
              justifyContent: "space-between",
            },
          ]}
        >
          <Txt style={{ fontSize: 12, color: c.green }}>
            Details & troubleshooting
          </Txt>
          {deliveryDetails ? (
            <ChevronDown size={16} color={c.green} />
          ) : (
            <ChevronRight size={16} color={c.green} />
          )}
        </Pressable>
        {deliveryDetails && (
          <View style={{ gap: 10 }}>
            <PlatformNote />
            {water.enabled && Platform.OS !== "web" && (
              <Txt style={{ fontSize: 12, color: c.muted }}>
                Water reminders are scheduled through{" "}
                {store.data.settings.waterScheduledThrough ||
                  "your next app visit"}
                . Opening the app refreshes the upcoming days.
              </Txt>
            )}
          </View>
        )}
      </View>
    </Workflow>
  );
}

export function MedicineReminderScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const store = useStore();
  const existing = store.data.settings.medications.find((m) => m.id === id);
  if (id && !existing)
    return (
      <Workflow title="Medication reminder" back={back}>
        <Empty title="Reminder not found" detail="It may have been removed." />
      </Workflow>
    );
  return <MedicineForm key={id || "new"} initial={existing} />;
}
function MedicineForm({ initial }: { initial?: MedicationReminder }) {
  const store = useStore();
  const { busy, error, setError, save } = useReminderSave();
  const [starting] = useState<MedicationReminder>(
    () =>
      initial || {
        id: newId(),
        name: "",
        medicines: "",
        times: ["09:00"],
        days: [1, 2, 3, 4, 5, 6, 7],
        enabled: false,
      },
  );
  const draft = useFormDraft(
    `medicine:${initial?.id || "new"}`,
    starting,
    (value): value is MedicationReminder =>
      medicationSchema
        .extend({
          name: z.string().max(120),
          days: z.array(z.number()),
          times: z.array(z.string()),
        })
        .safeParse(value).success,
    initial ? JSON.stringify(initial) : "new",
  );
  const { value: med, setValue: setMed } = draft;
  const patch = (values: Partial<MedicationReminder>) => {
    setMed((m) => ({ ...m, ...values }));
    setError("");
  };
  const submit = () => {
    const parsed = medicationSchema.safeParse(med);
    if (!parsed.success) {
      setError(
        "Add a name, choose at least one day, and choose different reminder times.",
      );
      return;
    }
    const medications = initial
      ? store.data.settings.medications.map((m) =>
          m.id === med.id ? parsed.data : m,
        )
      : [...store.data.settings.medications, parsed.data];
    void save({ medications })
      .then(async (saved) => {
        if (saved) {
          await draft.clear();
          back();
        }
      })
      .catch(() =>
        setError(
          "Reminder saved, but the old draft could not be cleared. Try discarding it.",
        ),
      );
  };
  if (!draft.ready)
    return (
      <Workflow title="Medication reminder" back={back}>
        <Txt>{draft.error || "Opening your reminder…"}</Txt>
      </Workflow>
    );
  return (
    <Workflow
      title="Medication reminder"
      back={() => {
        if (!busy) back();
      }}
      action={
        <Button
          label={busy ? "Saving…" : "Save reminder"}
          small
          icon={Check}
          disabled={busy || !draft.ready}
          onPress={submit}
        />
      }
    >
      <ErrorText>{error || draft.error}</ErrorText>

      {draft.ready && (
        <Field
          label="Reminder name"
          placeholder="Medicine name or a group name"
          value={med.name}
          maxLength={120}
          onChangeText={(name) => patch({ name })}
        />
      )}
      <Field
        label="Medicine list (optional)"
        placeholder="Names, one per line"
        value={med.medicines}
        maxLength={500}
        multiline
        onChangeText={(medicines) => patch({ medicines })}
      />
      <View style={[s.card, { padding: 18, gap: 14 }]}>
        <Enabled
          value={med.enabled}
          onChange={(enabled) => patch({ enabled })}
        />
        <Txt style={{ fontSize: 12, color: c.muted }}>
          Your phone shows the name and list at each saved time.
        </Txt>
      </View>
      <View style={{ gap: 12 }}>
        <Heading size={20}>Reminder times</Heading>
        <Txt style={{ fontSize: 12, color: c.muted }}>
          Your phone’s local time
        </Txt>
        {med.times.map((time, i) => (
          <View key={i} style={[s.row, { alignItems: "flex-end" }]}>
            <View style={{ flex: 1 }}>
              <TimeField
                label={`Time ${i + 1}`}
                value={time}
                onChange={(value) =>
                  patch({
                    times: med.times.map((t, index) =>
                      index === i ? value : t,
                    ),
                  })
                }
              />
            </View>
            {med.times.length > 1 && (
              <IconButton
                label={`Remove time ${i + 1}`}
                icon={X}
                onPress={() =>
                  patch({ times: med.times.filter((_, index) => index !== i) })
                }
              />
            )}
          </View>
        ))}
        {med.times.length < 8 && (
          <Button
            label="Add another time"
            small
            variant="ghost"
            icon={Plus}
            onPress={() => {
              const time =
                Array.from(
                  { length: 24 },
                  (_, h) => `${String(h).padStart(2, "0")}:00`,
                ).find((t) => t >= "09:00" && !med.times.includes(t)) ||
                "08:00";
              patch({ times: [...med.times, time] });
            }}
          />
        )}
      </View>
      <Days value={med.days} onChange={(days) => patch({ days })} />
      <PlatformNote />
      {Platform.OS === "android" && (
        <Txt style={{ fontSize: 12, color: c.muted }}>
          When you enable this, Android may ask you to allow Alarms & reminders
          for medication times.
        </Txt>
      )}
      <DraftFooter
        status={
          draft.error ||
          (draft.restored
            ? "Your unfinished reminder is here."
            : "Your progress is saved as you go.")
        }
        disabled={busy || !draft.ready}
        onDiscard={() =>
          void draft
            .discard()
            .catch(() => setError("Couldn’t discard draft. Try again."))
        }
      />
    </Workflow>
  );
}

export function WaterReminderScreen() {
  const store = useStore();
  const { busy, error, setError, save } = useReminderSave();
  const [initial] = useState(store.data.settings.water);
  const draft = useFormDraft(
    "water",
    initial,
    (value): value is typeof initial =>
      waterSchema.safeParse(value).success ||
      (typeof value === "object" &&
        value !== null &&
        z
          .object({
            enabled: z.boolean(),
            start: z.string(),
            end: z.string(),
            interval: z.number(),
            days: z.array(z.number()),
          })
          .safeParse(value).success),
  );
  const { value: water, setValue: setWater } = draft;
  const formatTime = useTimeLabel();
  const patch = (values: Partial<typeof water>) => {
    setWater((w) => ({ ...w, ...values }));
    setError("");
  };
  const valid = waterSchema.safeParse(water);
  const times = valid.success ? waterTimes(valid.data) : [];
  const submit = () => {
    if (!valid.success) {
      setError(
        "Choose at least one day, and set the end after the start on the same day.",
      );
      return;
    }
    void save({ water: valid.data })
      .then(async (saved) => {
        if (saved) {
          await draft.clear();
          back();
        }
      })
      .catch(() =>
        setError(
          "Reminder saved, but the old draft could not be cleared. Try discarding it.",
        ),
      );
  };
  if (!draft.ready)
    return (
      <Workflow title="Water reminders" back={back}>
        <Txt>{draft.error || "Opening your reminder…"}</Txt>
      </Workflow>
    );
  return (
    <Workflow
      title="Water reminders"
      back={() => {
        if (!busy) back();
      }}
      action={
        <Button
          label={busy ? "Saving…" : "Save water"}
          small
          icon={Check}
          disabled={busy || !draft.ready}
          onPress={submit}
        />
      }
    >
      <ErrorText>{error}</ErrorText>

      <Heading size={24}>Water, at your own pace.</Heading>
      <Enabled
        label="Enable water reminders"
        value={water.enabled}
        onChange={(enabled) => patch({ enabled })}
      />
      <View style={s.row}>
        <View style={{ flex: 1 }}>
          <TimeField
            label="Start time"
            value={water.start}
            onChange={(start) => patch({ start })}
          />
        </View>
        <View style={{ flex: 1 }}>
          <TimeField
            label="End time"
            value={water.end}
            onChange={(end) => patch({ end })}
          />
        </View>
      </View>
      <View style={{ gap: 10 }}>
        <Txt style={{ fontFamily: f.medium }}>Remind me every</Txt>
        <InlineOptions
          label="Water interval"
          value={String(water.interval)}
          onChange={(interval) => patch({ interval: Number(interval) })}
          options={[
            { value: "30", label: "30m" },
            { value: "60", label: "1h" },
            { value: "90", label: "90m" },
            { value: "120", label: "2h" },
            { value: "180", label: "3h" },
            { value: "240", label: "4h" },
          ]}
        />
      </View>
      <Days value={water.days} onChange={(days) => patch({ days })} />
      {!!times.length && (
        <View
          testID="water-schedule-preview"
          style={[s.card, { padding: 16, gap: 10, backgroundColor: c.sage }]}
        >
          <Txt style={{ fontFamily: f.medium }}>
            {times.length} reminders on each selected day
          </Txt>
          <Txt style={{ fontSize: 13, color: c.green, lineHeight: 24 }}>
            {times.map(formatTime).join(" · ")}
          </Txt>
          <Txt style={{ color: c.muted, fontSize: 12 }}>
            No reminders outside these hours. Save to apply your changes.
          </Txt>
        </View>
      )}
      <PlatformNote />
      <DraftFooter
        status={
          draft.error ||
          (draft.restored
            ? "Your unfinished reminder is here."
            : "Your progress is saved as you go.")
        }
        disabled={busy || !draft.ready}
        onDiscard={() =>
          void draft
            .discard()
            .catch(() => setError("Couldn’t discard draft. Try again."))
        }
      />
    </Workflow>
  );
}
