import { TimeField, useTimeLabel } from "./time-field";
import React, { useRef, useState } from "react";
import {
  Platform,
  Pressable,
  Switch,
  useWindowDimensions,
  View,
} from "react-native";
import { router } from "expo-router";
import {
  Bell,
  Settings2,
  Check,
  ChevronRight,
  Download,
  HardDrive,
  Link,
  LockKeyhole,
  MapPin,
  Moon,
  Pill,
  Sun,
  TodayIcon,
  Upload,
  UserRound,
  type AppIcon,
} from "./icons";
import { colors as c, fonts as f } from "../theme";
import { type AppState, type Settings, settingsSchema } from "../lib/model";
import { useStore } from "../lib/store";
import { pausedReminders } from "../lib/notification-plan";
import { applyReminders } from "../lib/reminders";
import { exportBackup, importBackup } from "../lib/backup";
import { useUI } from "./shell";
import { Workflow } from "./workflows";
import { InlineOptions } from "./filters";
import { Button, Field, Heading, s, Txt } from "./ui";

const backToSettings = () =>
  router.canGoBack() ? router.back() : router.replace("/settings");
const hint = { fontSize: 13, lineHeight: 20, color: c.muted };
const divider = { height: 1, backgroundColor: c.line };
const weekdays = [
  [2, "Mon"],
  [3, "Tue"],
  [4, "Wed"],
  [5, "Thu"],
  [6, "Fri"],
  [7, "Sat"],
  [1, "Sun"],
] as const;
function SettingRow({
  title,
  detail,
  icon: Icon,
  onPress,
  first = false,
  tint = c.sage,
  label,
}: {
  title: string;
  detail: string;
  icon: AppIcon;
  onPress: () => void;
  first?: boolean;
  tint?: string;
  label?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label || title}
      accessibilityHint={detail}
      onPress={onPress}
      style={({ pressed }) => [
        s.row,
        {
          minHeight: 78,
          gap: 12,
          paddingHorizontal: 16,
          paddingVertical: 15,
          borderTopWidth: first ? 0 : 1,
          borderColor: c.line,
          backgroundColor: pressed ? c.inset : c.card,
        },
      ]}
    >
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: 11,
          backgroundColor: tint,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon size={18} color={c.green} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <Txt style={{ fontFamily: f.medium, fontSize: 14 }}>{title}</Txt>
        <Txt style={{ fontSize: 12, lineHeight: 18, color: c.muted }}>
          {detail}
        </Txt>
      </View>
      <ChevronRight size={17} color={c.muted} />
    </Pressable>
  );
}
function SettingsGroup({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View
      testID={`settings-group-${title.toLowerCase().replace(/[^a-z]+/g, "-")}`}
      style={{ gap: 10 }}
    >
      <Txt
        accessibilityRole="header"
        style={{
          fontFamily: f.medium,
          fontSize: 13,
          color: c.muted,
          paddingLeft: 4,
        }}
      >
        {title}
      </Txt>
      <View style={[s.card, { padding: 0, overflow: "hidden" }]}>
        {children}
      </View>
    </View>
  );
}
export function SettingsScreen() {
  const { data } = useStore();
  const format = useTimeLabel();
  const { width, fontScale } = useWindowDimensions();
  const wide = width >= 1150 && fontScale <= 1.3;
  const pref = data.settings;
  const daily = [
    pref.checkin === "open"
      ? "On app open"
      : pref.checkin === "scheduled"
        ? format(pref.checkinTime)
        : "",
    pref.review ? `Evening · ${format(pref.reviewTime)}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const medicines = pref.medications.filter((m) => m.enabled).length;
  const care = [
    medicines
      ? `${medicines} ${medicines === 1 ? "medicine" : "medicines"}`
      : "",
    pref.water.enabled ? "Water on" : "",
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <Workflow
      title="Settings"
      maxWidth={900}
      back={() => (router.canGoBack() ? router.back() : router.replace("/"))}
    >
      <View style={[s.card, { padding: 0, overflow: "hidden" }]}>
        <SettingRow
          first
          title={pref.name || "Your profile"}
          label="Profile"
          detail="Name & personal greeting"
          icon={UserRound}
          tint={c.yellow}
          onPress={() => router.push("/profile-settings")}
        />
      </View>
      <View
        style={{
          flexDirection: wide ? "row" : "column",
          gap: 24,
          alignItems: "flex-start",
        }}
      >
        <View
          style={{
            width: wide ? undefined : "100%",
            flex: wide ? 1 : undefined,
            minWidth: 0,
            gap: 24,
          }}
        >
          <SettingsGroup title="Reminders">
            <SettingRow
              first
              title="Daily reminders"
              detail={daily || "Task check-in & evening review"}
              icon={Bell}
              onPress={() => router.push("/daily-reminders")}
            />
            <SettingRow
              title="Medication & water"
              detail={care || "Medicine times & water breaks"}
              icon={Pill}
              onPress={() => router.push("/health-reminders")}
            />
          </SettingsGroup>
          <SettingsGroup title="Privacy & data">
            <SettingRow
              first
              title="My cycle"
              detail="Private period calendar & notes"
              icon={LockKeyhole}
              tint={c.lavender}
              onPress={() => router.push("/my-cycle")}
            />
            <SettingRow
              title="Backup & restore"
              detail={`${data.entries.length} saved entries · Stored on this device`}
              icon={HardDrive}
              onPress={() => router.push("/data-settings")}
            />
          </SettingsGroup>
        </View>
        <View
          style={{
            width: wide ? undefined : "100%",
            flex: wide ? 1 : undefined,
            minWidth: 0,
          }}
        >
          <SettingsGroup title="AI assistant">
            <SettingRow
              first
              title="AI connection"
              detail="Gemini or Groq · Bring your own key"
              icon={Settings2}
              tint={c.yellow}
              onPress={() => router.push("/ai-settings")}
            />
          </SettingsGroup>
          <View style={{ height: 24 }} />
          <SettingsGroup title="Tools">
            <SettingRow
              first
              title="Saved places"
              detail="Rename locations across your items"
              icon={MapPin}
              onPress={() => router.push("/locations")}
            />
            <SettingRow
              title="Home-screen widget"
              detail="See tasks without opening the app"
              icon={TodayIcon}
              onPress={() => router.push("/widget-setup")}
            />
            <SettingRow
              title="Save a link"
              detail="Keep a link in a note or wishlist"
              icon={Link}
              onPress={() => router.push("/handle-share")}
            />
          </SettingsGroup>
        </View>
      </View>
    </Workflow>
  );
}
function LeaveChanges({
  stay,
  discard,
}: {
  stay: () => void;
  discard: () => void;
}) {
  return (
    <View style={[s.card, { gap: 12, backgroundColor: c.paper }]}>
      <Txt style={{ fontFamily: f.medium }}>Leave without saving?</Txt>
      <View style={s.wrap}>
        <Button small label="Keep editing" onPress={stay} />
        <Button
          small
          label="Discard changes"
          variant="ghost"
          onPress={discard}
        />
      </View>
    </View>
  );
}
export function ProfileSettingsScreen() {
  const store = useStore();
  const ui = useUI();
  const [name, setName] = useState(store.data.settings.name);
  const [leaving, setLeaving] = useState(false);
  const dirty = name.trim() !== store.data.settings.name;
  return (
    <Workflow
      title="Profile"
      maxWidth={600}
      back={() => (dirty ? setLeaving(true) : backToSettings())}
    >
      {leaving && (
        <LeaveChanges stay={() => setLeaving(false)} discard={backToSettings} />
      )}
      <View style={[s.card, { padding: 20, gap: 16 }]}>
        <Field
          label="Your name"
          placeholder="First name or nickname"
          value={name}
          onChangeText={setName}
          maxLength={40}
        />
        <Txt style={hint}>Optional. Used in your Today greeting.</Txt>
        <View
          style={[
            s.row,
            { justifyContent: "space-between", flexWrap: "wrap", gap: 8 },
          ]}
        >
          <Txt
            accessibilityLiveRegion="polite"
            style={{ fontSize: 12, color: c.muted }}
          >
            {dirty ? "Unsaved changes" : "Saved"}
          </Txt>
          <Button
            label="Save name"
            small
            icon={Check}
            disabled={!dirty || store.saving}
            onPress={() => {
              const trimmed = name.trim();
              store.updateSettings({ ...store.data.settings, name: trimmed });
              setName(trimmed);
              setLeaving(false);
              ui.notify(trimmed ? "Name updated." : "Name removed.");
            }}
          />
        </View>
      </View>
    </Workflow>
  );
}
type DailyPreferences = Pick<
  Settings,
  "checkin" | "checkinTime" | "review" | "reviewTime" | "days"
>;
const dailyPreferences = (settings: Settings): DailyPreferences => ({
  checkin: settings.checkin,
  checkinTime: settings.checkinTime,
  review: settings.review,
  reviewTime: settings.reviewTime,
  days: settings.days,
});
export function DailyRemindersScreen() {
  const store = useStore();
  const ui = useUI();
  const formatTime = useTimeLabel();
  const [settings, setSettings] = useState(() =>
    dailyPreferences(store.data.settings),
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [leaving, setLeaving] = useState(false);
  const dirty =
    JSON.stringify(settings) !==
    JSON.stringify(dailyPreferences(store.data.settings));
  const enabled = settings.checkin !== "off" || settings.review;
  const patch = (next: Partial<DailyPreferences>) => {
    if (pending.current) return;
    setSettings((s) => ({ ...s, ...next }));
    setError("");
  };
  const save = async () => {
    if (pending.current) return;
    const parsed = settingsSchema.safeParse({
      ...store.data.settings,
      ...settings,
    });
    if (!parsed.success) {
      setError("Choose at least one day for your reminders.");
      return;
    }
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const message = await store.saveReminders(dailyPreferences(parsed.data));
      setSettings(dailyPreferences(parsed.data));
      setLeaving(false);
      ui.notify(message);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Couldn’t save reminders. Try again.",
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  return (
    <Workflow
      title="Daily reminders"
      maxWidth={620}
      back={() => {
        if (busy) return;
        if (dirty) setLeaving(true);
        else backToSettings();
      }}
    >
      {leaving && (
        <LeaveChanges stay={() => setLeaving(false)} discard={backToSettings} />
      )}
      <Txt style={hint}>All times follow your device’s local time.</Txt>
      <View style={[s.card, { padding: 20, gap: 22 }]}>
        <View style={{ gap: 14 }}>
          <View style={s.row}>
            <Sun size={18} color={c.green} />
            <Txt style={{ fontFamily: f.bold, fontSize: 15 }}>
              Task check-in
            </Txt>
          </View>
          <Txt style={hint}>Choose when to review your tasks.</Txt>
          <InlineOptions
            label="Check-in reminder"
            value={settings.checkin}
            onChange={(checkin) => {
              if (!busy) patch({ checkin });
            }}
            options={[
              { value: "off", label: "Off" },
              {
                value: "open",
                label: "Open app",
                accessibilityLabel: "First app open",
              },
              {
                value: "scheduled",
                label: "Set time",
                accessibilityLabel: "Choose a time",
              },
            ]}
          />
          {settings.checkin !== "off" && (
            <Txt style={hint}>
              {settings.checkin === "open"
                ? "Opens your check-in once on selected days. No notification."
                : "Notification at your chosen time."}
            </Txt>
          )}
          {settings.checkin === "scheduled" && (
            <TimeField
              label="Check-in time"
              value={settings.checkinTime}
              onChange={(checkinTime) => patch({ checkinTime })}
            />
          )}
        </View>
        <View style={divider} />
        <View style={{ gap: 12 }}>
          <View style={[s.row, { justifyContent: "space-between" }]}>
            <View style={[s.row, { flex: 1 }]}>
              <Moon size={18} color={c.green} />
              <Txt style={{ fontFamily: f.bold, fontSize: 15 }}>
                Evening review
              </Txt>
            </View>
            <Switch
              accessibilityLabel="Evening reviews"
              value={settings.review}
              disabled={busy}
              onValueChange={(review) => patch({ review })}
              trackColor={{ true: c.green, false: c.line }}
            />
          </View>
          <Txt style={hint}>Review finished tasks and move the rest.</Txt>
          {settings.review && (
            <TimeField
              label="End-of-day time"
              value={settings.reviewTime}
              onChange={(reviewTime) => patch({ reviewTime })}
            />
          )}
        </View>
      </View>
      {enabled && (
        <View style={[s.card, { gap: 14, padding: 20 }]}>
          <Txt style={{ fontFamily: f.bold, fontSize: 14 }}>Repeat on</Txt>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {weekdays.map(([day, label]) => (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityState={{
                  selected: settings.days.includes(day),
                }}
                aria-selected={settings.days.includes(day)}
                key={day}
                disabled={busy}
                onPress={() =>
                  patch({
                    days: settings.days.includes(day)
                      ? settings.days.filter((d) => d !== day)
                      : [...settings.days, day].sort(),
                  })
                }
                style={({ pressed }) => ({
                  flexGrow: 1,
                  minWidth: 44,
                  minHeight: 44,
                  borderRadius: 12,
                  backgroundColor: settings.days.includes(day)
                    ? c.green
                    : c.paper,
                  justifyContent: "center",
                  alignItems: "center",
                  opacity: pressed ? 0.6 : 1,
                })}
              >
                <Txt
                  style={{
                    fontSize: 11,
                    fontFamily: f.medium,
                    color: settings.days.includes(day) ? c.white : c.muted,
                  }}
                >
                  {label}
                </Txt>
              </Pressable>
            ))}
          </View>
          <View style={s.wrap}>
            <Button
              label="Every day"
              variant="ghost"
              small
              onPress={() => patch({ days: [1, 2, 3, 4, 5, 6, 7] })}
            />
            <Button
              label="Weekdays"
              variant="ghost"
              small
              onPress={() => patch({ days: [2, 3, 4, 5, 6] })}
            />
          </View>
        </View>
      )}

      <View style={{ gap: 14 }}>
        {Platform.OS === "web" && (
          <Txt style={{ fontSize: 12, lineHeight: 19, color: c.muted }}>
            Phone notifications need the installed app. This preview saves your
            preferences.
          </Txt>
        )}
        {!!error && (
          <Txt accessibilityRole="alert" style={{ color: c.danger }}>
            {error}
          </Txt>
        )}
        <View
          style={[
            s.row,
            { flexWrap: "wrap", justifyContent: "space-between", gap: 8 },
          ]}
        >
          <Txt
            accessibilityLiveRegion="polite"
            style={{ fontSize: 12, color: c.muted }}
          >
            {dirty ? "Unsaved changes" : "Reminders saved"}
          </Txt>
          <Button
            label={busy ? "Saving…" : "Save reminders"}
            icon={Check}
            disabled={busy || !dirty}
            onPress={() => void save()}
          />
        </View>
        <View
          testID="reminder-status"
          style={{
            borderTopWidth: 1,
            borderColor: c.line,
            paddingTop: 14,
            gap: 4,
          }}
        >
          <Txt style={{ fontSize: 12, fontFamily: f.medium }}>
            Current schedule
          </Txt>
          {store.data.settings.checkin === "off" &&
          !store.data.settings.review ? (
            <Txt style={hint}>No reminders set.</Txt>
          ) : (
            <>
              {store.data.settings.checkin !== "off" && (
                <Txt style={hint}>
                  {store.data.settings.checkin === "open"
                    ? "Daily tasks: when you open the app"
                    : `Daily tasks: ${formatTime(store.data.settings.checkinTime)}`}
                </Txt>
              )}
              {store.data.settings.review && (
                <Txt style={hint}>
                  End of day: {formatTime(store.data.settings.reviewTime)}
                </Txt>
              )}
              <Txt style={{ fontSize: 12, color: c.muted }}>
                {weekdays
                  .filter(([day]) => store.data.settings.days.includes(day))
                  .map(([, label]) => label)
                  .join(" · ")}
              </Txt>
            </>
          )}
        </View>
      </View>
    </Workflow>
  );
}
export function DataSettingsScreen() {
  const store = useStore();
  const ui = useUI();
  const [backup, setBackup] = useState<AppState | null>(null);
  const [backupError, setBackupError] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const restore = async () => {
    if (!backup || pending.current) return;
    pending.current = true;
    setBusy(true);
    setBackupError("");
    const restored = {
      ...backup,
      entries: backup.entries.map((e) => ({ ...e, reminderTime: "" })),
      settings: pausedReminders(backup.settings),
    };
    try {
      await applyReminders(restored.settings, store.data.settings);
      store.replace(restored);
      setBackup(null);
      ui.notify("Backup restored.");
    } catch {
      setBackupError("Couldn’t restore your backup. Try again.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  const transfer = async (direction: "export" | "import") => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setBackupError("");
    try {
      if (direction === "export") await exportBackup(store.data);
      else setBackup(await importBackup());
    } catch {
      setBackupError(
        direction === "export"
          ? "Couldn’t export your backup. Try again."
          : "Choose a valid Psyduck backup file.",
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  return (
    <Workflow
      title="Backup & restore"
      maxWidth={620}
      back={() => {
        if (!busy) backToSettings();
      }}
    >
      <View style={[s.card, { padding: 20, gap: 12 }]}>
        <View style={s.row}>
          <HardDrive size={20} color={c.green} />
          <Heading size={23}>On this device</Heading>
        </View>
        <Txt style={hint}>
          {store.data.entries.length} saved entries. Cloud sync is off.
        </Txt>
        <Txt style={hint}>
          Keep a backup before changing phones or uninstalling.
        </Txt>
      </View>
      <View style={[s.card, { padding: 20, gap: 12 }]}>
        <Heading size={21}>Save a copy</Heading>
        <Txt style={hint}>
          Tasks, items, notes, wishes and reminder settings.
        </Txt>
        <View style={{ alignSelf: "flex-start" }}>
          <Button
            label="Export backup"
            icon={Download}
            disabled={busy}
            onPress={() => void transfer("export")}
          />
        </View>
      </View>
      <View style={[s.card, { padding: 20, gap: 12 }]}>
        <Heading size={21}>Restore a copy</Heading>
        <Txt style={hint}>
          Choose a backup file. Review it before replacing your data.
        </Txt>
        <View style={{ alignSelf: "flex-start" }}>
          <Button
            label="Restore backup"
            icon={Upload}
            variant="secondary"
            disabled={busy}
            onPress={() => void transfer("import")}
          />
        </View>
        {!!backupError && (
          <Txt accessibilityRole="alert" style={{ color: c.danger }}>
            {backupError}
          </Txt>
        )}
        {backup && (
          <View
            style={{
              backgroundColor: c.peach,
              padding: 16,
              borderRadius: 12,
              gap: 14,
            }}
          >
            <Txt style={{ fontFamily: f.bold }}>Replace current data?</Txt>
            <Txt style={{ fontSize: 13 }}>
              Restore {backup.entries.length} entries. This replaces your
              current data and turns off reminders. Export a backup first if
              needed.
            </Txt>
            <Button
              label="Replace from backup"
              disabled={busy}
              onPress={() => void restore()}
            />
            <Button
              label="Cancel restore"
              variant="ghost"
              disabled={busy}
              onPress={() => setBackup(null)}
            />
          </View>
        )}
      </View>
      <View style={[s.row, { gap: 10, alignItems: "flex-start" }]}>
        <LockKeyhole size={16} color={c.muted} />
        <Txt style={{ flex: 1, fontSize: 12, color: c.muted, lineHeight: 19 }}>
          My cycle is separate and isn’t included in these backups. Export its
          history inside My cycle.
        </Txt>
      </View>
    </Workflow>
  );
}
