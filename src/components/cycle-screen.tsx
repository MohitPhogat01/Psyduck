import { useCallback, useEffect, useRef, useState } from "react";
import {
  AppState,
  Platform,
  Switch,
  View,
  useWindowDimensions,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { addDays, dateLabel, dayKey, newId } from "../lib/model";
import {
  cycleEstimate,
  daysBetween,
  logSchema,
  phaseOn,
  phaseStyles,
  saveLog,
  savePeriod,
  symptoms,
  type CycleData,
  type CycleLog,
  type Period,
} from "../lib/cycle/model";
import {
  deviceLockAvailable,
  openVault,
  resetVault,
  vaultExists,
  vaultLockKind,
  type LockKind,
  type VaultSession,
} from "../lib/cycle/vault";
import { demoCycle } from "../lib/cycle/demo";
import { getCycleShortcut, setCycleShortcut } from "../lib/cycle/visibility";
import { setCycleReminder } from "../lib/cycle/reminder";
import { exportCycle } from "../lib/cycle/export";
import { colors as c, fonts as f } from "../theme";
import { BookOpen, Check, Download, LockKeyhole, Plus, Trash2 } from "./icons";
import { Button, Chip, Field, Heading, s, Txt } from "./ui";
import { Workflow } from "./workflows";
import { CycleCalendar } from "./cycle-calendar";
import { FilterTabs, InlineOptions } from "./filters";
import { DateField } from "./date-field";
import { TimeField } from "./time-field";

const leave = () =>
  router.canGoBack() ? router.back() : router.replace("/settings");
const errorMessage = (e: unknown) =>
  e instanceof Error
    ? e.message
    : "Couldn’t save this change. Please try again.";
export function CycleScreen() {
  const [demo, setDemo] = useState(false);
  const [kind, setKind] = useState<LockKind>("pin");
  const [exists, setExists] = useState<boolean | null>(null);
  const [session, setSession] = useState<VaultSession | null>(null);
  const [passphrase, setPassphrase] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [resetting, setResetting] = useState(false);
  const [available, setAvailable] = useState(false);
  const [deviceLock, setDeviceLock] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const generation = useRef(0);
  const lock = useCallback(() => {
    generation.current++;
    setSession(null);
    setDemo(false);
    setError("");
    void vaultLockKind()
      .then(setKind)
      .catch(() => {});
    setPassphrase("");
    setConfirmation("");
    setBusy(false);
  }, []);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      void Promise.all([vaultExists(), deviceLockAvailable(), vaultLockKind()])
        .then(([found, canLock, savedKind]) => {
          if (active) {
            setExists(found);
            setKind(savedKind);
            setAvailable(canLock);
            setDeviceLock(canLock);
          }
        })
        .catch((e) => {
          if (active) setError(errorMessage(e));
        });
      return () => {
        active = false;
        lock();
      };
    }, [lock]),
  );
  useEffect(() => {
    // Lock after backgrounding; native biometric prompts may briefly make the app inactive.
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background") lock();
    });
    if (Platform.OS === "web") {
      const hide = () => {
        if (document.visibilityState === "hidden") lock();
      };
      document.addEventListener("visibilitychange", hide);
      return () => {
        sub.remove();
        document.removeEventListener("visibilitychange", hide);
      };
    }
    return () => sub.remove();
  }, [lock]);
  const unlock = async () => {
    if (busy || exists === null) return;
    if (Platform.OS === "web" && !exists && passphrase !== confirmation) {
      setError("The two PINs don’t match.");
      return;
    }
    const token = ++generation.current;
    setBusy(true);
    setError("");
    try {
      const next = await openVault(passphrase, !exists, deviceLock);
      if (token === generation.current) {
        setSession(next);
        setExists(true);
        setPassphrase("");
        setConfirmation("");
      }
    } catch (e) {
      if (token === generation.current) setError(errorMessage(e));
    } finally {
      if (token === generation.current) setBusy(false);
    }
  };
  if (session)
    return (
      <CycleJournal
        session={session}
        demo={demo}
        lock={lock}
        removed={() => {
          lock();
          setExists(false);
        }}
      />
    );
  return (
    <Workflow title="My cycle" back={leave} maxWidth={620}>
      <View style={{ gap: 14, paddingTop: 16 }}>
        <View
          style={{
            width: 48,
            height: 48,
            borderRadius: 16,
            backgroundColor: "#E8E0F0",
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <LockKeyhole size={22} color="#604E71" />
        </View>
        <Heading size={30}>
          {exists ? "Your private journal" : "A little space for your cycle"}
        </Heading>
        <Txt style={{ color: c.muted, lineHeight: 22 }}>
          {exists
            ? "Unlock to see your calendar, period dates and daily notes."
            : "Record your period, notice patterns, and keep the details to yourself."}
        </Txt>
      </View>
      {!exists && exists !== null && (
        <View
          style={{
            flexDirection: "row",
            height: 8,
            borderRadius: 4,
            overflow: "hidden",
          }}
        >
          {Object.values(phaseStyles).map((t) => (
            <View key={t.title} style={{ flex: 1, backgroundColor: t.color }} />
          ))}
        </View>
      )}
      <View style={[s.card, { gap: 16 }]}>
        <Heading size={20}>
          {exists ? "Unlock My cycle" : "Set up your private space"}
        </Heading>
        <Txt style={{ color: c.muted, fontSize: 13, lineHeight: 20 }}>
          Encrypted on this device. Excluded from search, widgets, shared spaces
          and regular app backups.
        </Txt>
        {Platform.OS === "web" ? (
          <>
            <LockFields
              legacy={Boolean(exists) && kind === "passphrase"}
              secret={passphrase}
              setSecret={setPassphrase}
              confirmation={confirmation}
              setConfirmation={setConfirmation}
              existing={Boolean(exists)}
              disabled={busy}
            />
            <Txt style={{ fontSize: 12, color: c.muted, lineHeight: 19 }}>
              {exists && kind === "passphrase"
                ? "Enter your old passphrase to keep your records, then choose Privacy → Change PIN. New locks use four digits only."
                : "Choose four digits you’ll remember. If you forget your PIN or clear browser data, this journal cannot be recovered."}
            </Txt>
          </>
        ) : (
          !exists && (
            <>
              <View style={s.row}>
                <Txt style={{ flex: 1 }}>Require Face ID or fingerprint</Txt>
                <Switch
                  trackColor={{ true: c.green, false: c.line }}
                  accessibilityLabel="Require device authentication"
                  disabled={!available}
                  value={deviceLock}
                  onValueChange={setDeviceLock}
                />
              </View>
              <Txt style={{ fontSize: 12, color: c.muted, lineHeight: 19 }}>
                {available
                  ? "Changing enrolled biometrics can make a protected journal inaccessible. Your journal is not restored by ordinary app backups."
                  : "Set up biometrics in your phone settings to use this extra lock. Records are still encrypted on this device."}
              </Txt>
            </>
          )
        )}
        {!!error && (
          <Txt
            accessibilityRole="alert"
            style={{ color: c.danger, fontSize: 13 }}
          >
            {error}
          </Txt>
        )}
        <Button
          label={
            busy
              ? "Opening…"
              : exists
                ? "Unlock My cycle"
                : "Create private journal"
          }
          icon={LockKeyhole}
          disabled={busy || exists === null}
          onPress={() => void unlock()}
        />
      </View>
      <View style={[s.card, { gap: 8, backgroundColor: "#F3EDF5" }]}>
        <Heading size={20}>Take a look around</Heading>
        <Txt style={{ fontSize: 13, lineHeight: 20, color: c.muted }}>
          Explore a calendar with sample periods, phases and daily logs. Your
          own journal stays separate.
        </Txt>
        <View style={{ alignSelf: "flex-start" }}>
          <Button
            label="Try demo"
            variant="secondary"
            small
            disabled={busy || exists === null}
            onPress={() => {
              setDemo(true);
              setSession({
                data: demoCycle(),
                save: async () => {},
                destroy: async () => {},
              });
            }}
          />
        </View>
      </View>
      {exists && (
        <View style={{ gap: 10 }}>
          <Button
            small
            label="Delete locked journal"
            variant="ghost"
            disabled={busy}
            onPress={() => setResetting(!resetting)}
          />
          {resetting && (
            <View style={[s.card, { gap: 12 }]}>
              <Txt style={{ fontSize: 13, lineHeight: 20 }}>
                Forgotten locks cannot be recovered. Deleting removes all cycle
                records on this device and cancels the check-in. This cannot be
                undone.
              </Txt>
              <Button
                label="Delete journal permanently"
                variant="danger"
                disabled={busy}
                onPress={() => {
                  setBusy(true);
                  setError("");
                  void (async () => {
                    try {
                      await setCycleReminder(false, "20:00");
                      await resetVault();
                      await setCycleShortcut(false);
                      setExists(false);
                      setResetting(false);
                      setPassphrase("");
                      setConfirmation("");
                    } catch (e) {
                      setError(errorMessage(e));
                    } finally {
                      setBusy(false);
                    }
                  })();
                }}
              />
            </View>
          )}
        </View>
      )}
    </Workflow>
  );
}

function CycleJournal({
  session,
  lock,
  removed,
  demo = false,
}: {
  session: VaultSession;
  demo?: boolean;
  lock: () => void;
  removed: () => void;
}) {
  const [data, setData] = useState(session.data);
  const [shortcut, setShortcut] = useState(false);
  useEffect(() => {
    let active = true;
    if (demo) return;
    void getCycleShortcut()
      .then((value) => {
        if (active) setShortcut(value);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [demo]);
  const [today, setToday] = useState(dayKey());
  const [selected, setSelected] = useState(today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [tab, setTab] = useState("Calendar");
  const [editor, setEditor] = useState<
    { kind: "period"; period: Period } | { kind: "log"; date: string } | null
  >(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [undo, setUndo] = useState<CycleData | null>(null);
  const [confirm, setConfirm] = useState<"delete" | "export" | null>(null);
  const [explain, setExplain] = useState(false);
  const [reminder, setReminder] = useState(data.reminder);
  const [reminderTime, setReminderTime] = useState(data.reminderTime);
  const { width, fontScale } = useWindowDimensions();
  const wide = width >= 850 && fontScale <= 1.3;
  useEffect(() => {
    const timer = setInterval(() => setToday(dayKey()), 30000);
    return () => clearInterval(timer);
  }, []);
  const commit = async (
    next: CycleData,
    message = "Saved privately.",
    allowUndo = false,
  ) => {
    if (busyRef.current) return false;
    busyRef.current = true;
    setBusy(true);
    setError("");
    try {
      await session.save(next);
      setUndo(allowUndo ? data : null);
      setData(next);
      setNotice(message);
      return true;
    } catch (e) {
      setError(errorMessage(e));
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };
  const periodFor = (date: string) =>
    data.periods.find((p) => date >= p.start && date <= p.end);
  const editPeriod = (date = selected) => {
    setError("");
    setEditor({
      kind: "period",
      period: periodFor(date) ?? {
        id: newId(),
        start: date > today ? today : date,
        end: date > today ? today : date,
      },
    });
  };
  const phase = phaseOn(selected, data);
  const tone = phase ? phaseStyles[phase.phase] : null;
  const log = data.logs.find((l) => l.date === selected);
  const estimate = cycleEstimate(data);
  const upcoming = data.estimates ? estimate.prediction : null;
  const latest = [...data.periods].sort((a, b) =>
    b.start.localeCompare(a.start),
  )[0];
  const controls = (
    <>
      <View style={{ gap: 10 }}>
        <View style={s.row}>
          <Txt style={{ flex: 1, fontFamily: f.medium }}>
            Show estimated phases
          </Txt>
          <Switch
            trackColor={{ true: c.green, false: c.line }}
            accessibilityLabel="Show estimated phases"
            value={data.estimates}
            disabled={busy}
            onValueChange={(value) =>
              void commit(
                { ...data, estimates: value },
                value ? "Estimates on." : "Estimates hidden.",
              )
            }
          />
        </View>
        {data.estimates && estimate.reason && (
          <Txt style={{ fontSize: 12, lineHeight: 19, color: c.muted }}>
            {estimate.reason}
          </Txt>
        )}
        {data.estimates && (
          <Txt style={{ fontSize: 12, lineHeight: 19, color: c.muted }}>
            Estimates only · Not for contraception.
          </Txt>
        )}
        <View style={{ alignSelf: "flex-start" }}>
          <Button
            small
            label={explain ? "Less info" : "About estimates"}
            variant="ghost"
            onPress={() => setExplain(!explain)}
          />
        </View>
        {explain && (
          <Txt style={{ fontSize: 12, lineHeight: 20, color: c.muted }}>
            Based on your recorded dates. Dashed bands are estimates, not
            confirmed phases or ovulation. Pause estimates during pregnancy,
            hormonal contraception or changes to your usual pattern.
          </Txt>
        )}
      </View>
    </>
  );
  if (editor)
    return (
      <CycleEntryEditor
        key={editor.kind === "period" ? editor.period.id : editor.date}
        editor={editor}
        data={data}
        today={today}
        busy={busy}
        error={error}
        cancel={() => {
          setEditor(null);
          setError("");
        }}
        save={async (next) => {
          if (await commit(next)) {
            setEditor(null);
          }
        }}
      />
    );
  return (
    <Workflow
      title="My cycle"
      maxWidth={1000}
      back={demo ? lock : leave}
      action={
        <Button
          small
          label={demo ? "Exit demo" : "Lock"}
          variant="ghost"
          icon={LockKeyhole}
          onPress={lock}
          disabled={busy}
        />
      }
    >
      {demo && (
        <View
          style={{
            padding: 14,
            borderRadius: 12,
            gap: 4,
            backgroundColor: "#F3EDF5",
          }}
        >
          <Txt style={{ fontFamily: f.medium, fontSize: 13 }}>
            Demo · Sample data
          </Txt>
          <Txt style={{ fontSize: 12, color: c.muted, lineHeight: 19 }}>
            Try editing dates and logs. Changes disappear when you exit;
            reminders and sharing are off.
          </Txt>
        </View>
      )}
      <View style={{ gap: 6 }}>
        <Heading size={28}>Your cycle</Heading>
        <View style={[s.row, { justifyContent: "space-between", gap: 12 }]}>
          <Txt style={{ flex: 1, fontSize: 12, color: c.muted }}>
            {latest
              ? `Last start · ${dateLabel(latest.start, today)}`
              : "Start with the dates you remember."}
          </Txt>
          <Button
            small
            label="Log period"
            icon={Plus}
            onPress={() => editPeriod(today)}
            disabled={busy}
          />
        </View>
      </View>
      <FilterTabs
        label="Cycle sections"
        value={tab}
        onChange={(value) => {
          setTab(value);
          setError("");
          setConfirm(null);
        }}
        options={["Calendar", "History", "Privacy"]}
      />
      {!!error && (
        <Txt
          accessibilityRole="alert"
          style={{ color: c.danger, fontSize: 13 }}
        >
          {error}
        </Txt>
      )}
      {!!notice && (
        <View style={[s.row, { flexWrap: "wrap", paddingVertical: 6 }]}>
          <Txt
            accessibilityLiveRegion="polite"
            style={{ flex: 1, fontSize: 12, color: c.green }}
          >
            {notice}
          </Txt>
          {undo && (
            <Button
              small
              label="Undo"
              variant="ghost"
              disabled={busy}
              onPress={() => void commit(undo, "Change undone.")}
            />
          )}
        </View>
      )}
      {tab === "Calendar" && (
        <>
          <View
            style={{
              flexDirection: wide ? "row" : "column",
              gap: 20,
              alignItems: "flex-start",
            }}
          >
            <View
              style={{
                width: wide ? undefined : "100%",
                flex: wide ? 1.4 : undefined,
                minWidth: 0,
                gap: 16,
              }}
            >
              <CycleCalendar
                data={data}
                month={month}
                setMonth={setMonth}
                selected={selected}
                select={setSelected}
                today={today}
              />
              <View
                style={[
                  s.row,
                  { justifyContent: "space-between", flexWrap: "wrap" },
                ]}
              >
                <Txt style={{ fontSize: 12, color: c.muted }}>
                  Tap a day to add a log.
                </Txt>
                <Button
                  small
                  label="Jump to today"
                  variant="ghost"
                  onPress={() => {
                    setMonth(today.slice(0, 7));
                    setSelected(today);
                  }}
                />
              </View>
            </View>
            <View
              style={{
                width: wide ? undefined : "100%",
                flex: wide ? 1 : undefined,
                minWidth: 0,
                gap: 16,
              }}
            >
              <View
                style={[
                  s.card,
                  {
                    gap: 14,
                    padding: 20,
                    backgroundColor: tone?.color ?? c.card,
                  },
                ]}
              >
                <Txt
                  style={{
                    fontFamily: f.medium,
                    fontSize: 12,
                    color: tone?.ink ?? c.muted,
                  }}
                >
                  {new Date(`${selected}T12:00:00`).toLocaleDateString(
                    undefined,
                    { weekday: "short", day: "numeric", month: "short" },
                  )}
                  {selected === today ? " · Today" : ""}
                </Txt>
                <Heading size={23} color={tone?.ink ?? c.ink}>
                  {tone
                    ? `${tone.title}${phase?.estimated ? " · estimated" : " · recorded"}`
                    : "Your daily check-in"}
                </Heading>
                {log ? (
                  <>
                    <Txt style={{ fontSize: 13, lineHeight: 21 }}>
                      Flow: {log.flow}
                      {log.symptoms.length
                        ? ` · ${log.symptoms.join(", ")}`
                        : ""}
                    </Txt>
                    <Txt style={{ fontSize: 12, color: c.muted }}>
                      Mood: {log.mood} · Energy: {log.energy}
                    </Txt>
                    {!!log.note && (
                      <Txt style={{ fontSize: 13, lineHeight: 21 }}>
                        {log.note}
                      </Txt>
                    )}
                  </>
                ) : (
                  <Txt
                    style={{
                      fontSize: 13,
                      lineHeight: 21,
                      color: tone?.ink ?? c.muted,
                    }}
                  >
                    {selected > today
                      ? "Logging opens on this date."
                      : "Add symptoms, mood or a note."}
                  </Txt>
                )}
                {selected <= today && (
                  <View style={s.wrap}>
                    <Button
                      small
                      label={log ? "Edit daily log" : "Log this day"}
                      icon={Plus}
                      onPress={() => {
                        setError("");
                        setEditor({ kind: "log", date: selected });
                      }}
                    />
                    <Button
                      small
                      label={
                        periodFor(selected)
                          ? "Edit period dates"
                          : "Add period dates"
                      }
                      variant="ghost"
                      onPress={() => editPeriod()}
                    />
                  </View>
                )}
              </View>
              {upcoming && (
                <View style={{ gap: 6, padding: 4 }}>
                  <Txt style={{ fontFamily: f.medium, fontSize: 13 }}>
                    Next period · estimated
                  </Txt>
                  <Txt style={{ fontSize: 13, color: c.muted, lineHeight: 21 }}>
                    {upcoming.latestStart < today
                      ? "Estimate passed. Add your latest period dates."
                      : `${dateLabel(upcoming.earliest, today)}–${dateLabel(upcoming.latestStart, today)}`}
                  </Txt>
                </View>
              )}
              <View style={[s.card, { padding: 18, gap: 12 }]}>{controls}</View>
            </View>
          </View>
        </>
      )}
      {tab === "History" && (
        <>
          <View style={{ gap: 6 }}>
            <Heading size={23}>Period history</Heading>
            <Txt style={{ fontSize: 13, color: c.muted }}>
              Recorded dates only. Correct a range whenever you need to.
            </Txt>
          </View>
          {!data.periods.length && (
            <View style={[s.card, { gap: 12 }]}>
              <BookOpen color={c.muted} size={24} />
              <Txt>No period dates yet.</Txt>
              <View style={{ alignSelf: "flex-start" }}>
                <Button
                  label="Add past period"
                  small
                  onPress={() => editPeriod(today)}
                />
              </View>
            </View>
          )}
          {!!data.periods.length && (
            <View
              style={[s.card, { paddingHorizontal: 18, paddingVertical: 0 }]}
            >
              {[...data.periods]
                .sort((a, b) => b.start.localeCompare(a.start))
                .map((p, i) => (
                  <View
                    key={p.id}
                    style={[
                      s.row,
                      {
                        flexWrap: "wrap",
                        paddingVertical: 14,
                        borderTopWidth: i ? 1 : 0,
                        borderColor: c.line,
                      },
                    ]}
                  >
                    <View style={{ flex: 1, minWidth: 150, gap: 5 }}>
                      <Txt style={{ fontFamily: f.medium }}>
                        {dateLabel(p.start, today)} – {dateLabel(p.end, today)}
                      </Txt>
                      <Txt style={{ fontSize: 12, color: c.muted }}>
                        {daysBetween(p.start, p.end) + 1} recorded days
                      </Txt>
                    </View>
                    <Button
                      label="Edit dates"
                      small
                      variant="ghost"
                      onPress={() => {
                        setError("");
                        setEditor({ kind: "period", period: p });
                      }}
                    />
                    <Button
                      label="Delete period"
                      small
                      variant="danger"
                      disabled={busy}
                      onPress={() =>
                        void commit(
                          {
                            ...data,
                            periods: data.periods.filter((v) => v.id !== p.id),
                          },
                          "Period dates removed.",
                          true,
                        )
                      }
                    />
                  </View>
                ))}
            </View>
          )}
          <Heading size={23}>Daily logs</Heading>
          {!data.logs.length && (
            <Txt style={{ color: c.muted }}>
              No symptoms or notes logged yet.
            </Txt>
          )}
          {[...data.logs]
            .sort((a, b) => b.date.localeCompare(a.date))
            .map((l) => (
              <View key={l.date} style={[s.card, { padding: 16, gap: 8 }]}>
                <Txt style={{ fontFamily: f.medium }}>
                  {dateLabel(l.date, today)}
                </Txt>
                <Txt style={{ color: c.muted, fontSize: 13 }}>
                  {[
                    l.flow !== "Not logged" ? `Flow: ${l.flow}` : "",
                    ...l.symptoms,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "Daily check-in"}
                </Txt>
                <View style={s.wrap}>
                  <Button
                    small
                    label="Edit log"
                    variant="ghost"
                    onPress={() => setEditor({ kind: "log", date: l.date })}
                  />
                  <Button
                    small
                    label="Delete log"
                    variant="danger"
                    disabled={busy}
                    onPress={() =>
                      void commit(
                        {
                          ...data,
                          logs: data.logs.filter((v) => v.date !== l.date),
                        },
                        "Daily log removed.",
                        true,
                      )
                    }
                  />
                </View>
              </View>
            ))}
        </>
      )}
      {tab === "Privacy" && demo && (
        <View style={[s.card, { gap: 12 }]}>
          <Heading size={21}>Just a preview</Heading>
          <Txt style={{ color: c.muted, fontSize: 13, lineHeight: 21 }}>
            These fictional records stay in this preview only. Create your own
            journal to choose a lock, set a private reminder or export your
            history.
          </Txt>
          <Button label="Leave demo" variant="secondary" onPress={lock} />
        </View>
      )}
      {tab === "Privacy" && !demo && (
        <>
          <View style={[s.card, { gap: 14 }]}>
            <View style={s.row}>
              <LockKeyhole size={20} color={c.green} />
              <Heading size={21}>Just for you</Heading>
            </View>
            <Txt style={{ color: c.muted, fontSize: 13, lineHeight: 21 }}>
              Your cycle records are encrypted on this device and stay out of
              regular backups, search and widgets. Nothing is sent to an
              analytics service or shared with friends.
            </Txt>
            <View style={s.row}>
              <Txt style={{ flex: 1, fontSize: 13 }}>
                Show a shortcut on Today
              </Txt>
              <Switch
                trackColor={{ true: c.green, false: c.line }}
                accessibilityLabel="Show cycle shortcut on Today"
                value={shortcut}
                onValueChange={(value) => {
                  void setCycleShortcut(value)
                    .then(() => setShortcut(value))
                    .catch((e) => setError(errorMessage(e)));
                }}
              />
            </View>
            <Txt style={{ color: c.muted, fontSize: 12, lineHeight: 19 }}>
              Leaving this screen or putting the app in the background locks the
              journal. Save an entry before leaving. Clearing this device’s data
              can remove your journal.
            </Txt>
          </View>
          {session.changeLock && (
            <ChangeJournalLock
              session={session}
              data={data}
              journalBusy={busy}
              begin={() => {
                if (busyRef.current) return false;
                busyRef.current = true;
                setBusy(true);
                return true;
              }}
              finish={() => {
                busyRef.current = false;
                setBusy(false);
              }}
            />
          )}
          <View style={[s.card, { gap: 16 }]}>
            <Heading size={21}>A discreet check-in</Heading>
            <View style={s.row}>
              <Txt style={{ flex: 1 }}>Daily reminder</Txt>
              <Switch
                trackColor={{ true: c.green, false: c.line }}
                accessibilityLabel="Cycle daily reminder"
                value={reminder}
                onValueChange={setReminder}
                disabled={busy}
              />
            </View>
            {reminder && (
              <TimeField
                label="Private check-in time"
                value={reminderTime}
                onChange={setReminderTime}
              />
            )}
            <Txt style={{ fontSize: 12, color: c.muted, lineHeight: 19 }}>
              The notification says “Your check-in reminder”. It doesn’t show
              period dates, phases or symptoms.
              {Platform.OS === "web"
                ? " Notifications are available in the installed Android or iPhone app."
                : ""}
            </Txt>
            <View style={{ alignSelf: "flex-start" }}>
              <Button
                small
                label="Save check-in"
                disabled={busy}
                onPress={() => {
                  if (busyRef.current) return;
                  busyRef.current = true;
                  setBusy(true);
                  setError("");
                  void (async () => {
                    try {
                      await setCycleReminder(reminder, reminderTime);
                      const next = { ...data, reminder, reminderTime };
                      try {
                        await session.save(next);
                      } catch (e) {
                        await setCycleReminder(
                          data.reminder,
                          data.reminderTime,
                        );
                        throw e;
                      }
                      setData(next);
                      setUndo(null);
                      setNotice(
                        Platform.OS === "web"
                          ? "Check-in preference saved. Alerts need the phone app."
                          : reminder
                            ? "Daily check-in scheduled."
                            : "Check-in paused.",
                      );
                    } catch (e) {
                      setError(errorMessage(e));
                    } finally {
                      busyRef.current = false;
                      setBusy(false);
                    }
                  })();
                }}
              />
            </View>
          </View>
          <View style={[s.card, { gap: 12 }]}>
            <Heading size={21}>Your data</Heading>
            <Txt style={{ fontSize: 13, color: c.muted, lineHeight: 21 }}>
              Export a readable copy for yourself or an appointment. Exported
              files are not encrypted.
            </Txt>
            <View style={s.wrap}>
              <Button
                small
                label="Export cycle history"
                icon={Download}
                variant="secondary"
                disabled={busy}
                onPress={() => setConfirm("export")}
              />
              <Button
                small
                label="Delete cycle data"
                icon={Trash2}
                variant="danger"
                disabled={busy}
                onPress={() => setConfirm("delete")}
              />
            </View>
            {confirm && (
              <View
                style={{
                  borderTopWidth: 1,
                  borderColor: c.line,
                  paddingTop: 14,
                  gap: 12,
                }}
              >
                <Txt style={{ fontSize: 13, lineHeight: 20 }}>
                  {confirm === "delete"
                    ? "Delete all cycle dates, logs and the encryption key, and cancel the check-in? This cannot be undone."
                    : "This file contains your private dates and notes. Only export it to somewhere you trust."}
                </Txt>
                <View style={s.wrap}>
                  <Button
                    small
                    label="Cancel"
                    variant="ghost"
                    onPress={() => setConfirm(null)}
                    disabled={busy}
                  />
                  <Button
                    small
                    label={
                      confirm === "delete"
                        ? "Delete all cycle data"
                        : "Export unencrypted copy"
                    }
                    variant={confirm === "delete" ? "danger" : "primary"}
                    disabled={busy}
                    onPress={() => {
                      if (busyRef.current) return;
                      busyRef.current = true;
                      setBusy(true);
                      setError("");
                      void (async () => {
                        try {
                          if (confirm === "delete") {
                            await setCycleReminder(false, data.reminderTime);
                            await session.destroy();
                            await setCycleShortcut(false);
                            removed();
                          } else {
                            await exportCycle(data);
                            setConfirm(null);
                          }
                        } catch (e) {
                          setError(errorMessage(e));
                        } finally {
                          busyRef.current = false;
                          setBusy(false);
                        }
                      })();
                    }}
                  />
                </View>
              </View>
            )}
          </View>
        </>
      )}
    </Workflow>
  );
}

function CycleEntryEditor({
  editor,
  data,
  today,
  busy,
  error,
  cancel,
  save,
}: {
  editor: { kind: "period"; period: Period } | { kind: "log"; date: string };
  data: CycleData;
  today: string;
  busy: boolean;
  error: string;
  cancel: () => void;
  save: (next: CycleData) => Promise<void>;
}) {
  const [period, setPeriod] = useState<Period>(
    editor.kind === "period"
      ? editor.period
      : { id: "", start: today, end: today },
  );
  const [log, setLog] = useState<CycleLog>(() =>
    logSchema.parse(
      data.logs.find(
        (l) => l.date === (editor.kind === "log" ? editor.date : ""),
      ) ?? { date: editor.kind === "log" ? editor.date : today },
    ),
  );
  const [localError, setLocalError] = useState("");
  const [discard, setDiscard] = useState(false);
  const [initial] = useState(() =>
    JSON.stringify(editor.kind === "period" ? period : log),
  );
  const dirty =
    JSON.stringify(editor.kind === "period" ? period : log) !== initial;
  const patch = (values: Partial<CycleLog>) =>
    setLog((old) => ({ ...old, ...values }));
  const submit = () => {
    setLocalError("");
    try {
      void save(
        editor.kind === "period"
          ? savePeriod(data, period, today)
          : saveLog(data, log, today),
      );
    } catch (e) {
      setLocalError(errorMessage(e));
    }
  };
  return (
    <Workflow
      title={editor.kind === "period" ? "Period dates" : "Daily cycle log"}
      back={() => {
        if (!busy) {
          if (dirty) setDiscard(true);
          else cancel();
        }
      }}
      action={
        <Button
          small
          label={busy ? "Saving…" : "Save entry"}
          icon={Check}
          disabled={busy}
          onPress={submit}
        />
      }
    >
      {!!(localError || error) && (
        <Txt
          accessibilityRole="alert"
          style={{ fontSize: 13, color: c.danger }}
        >
          {localError || error}
        </Txt>
      )}
      {discard && (
        <View style={[s.card, { gap: 10 }]}>
          <Txt>Leave without saving this entry?</Txt>
          <View style={s.wrap}>
            <Button
              small
              label="Keep editing"
              variant="secondary"
              onPress={() => setDiscard(false)}
            />
            <Button
              small
              label="Discard changes"
              variant="danger"
              onPress={cancel}
            />
          </View>
        </View>
      )}
      {editor.kind === "period" ? (
        <>
          <Heading size={27}>When was your period?</Heading>
          <Txt style={{ color: c.muted, fontSize: 13, lineHeight: 21 }}>
            Choose the days you’ve had bleeding. If it’s ongoing, record through
            today and extend the end date later.
          </Txt>
          <View style={[s.card, { gap: 18, padding: 18 }]}>
            <DateField
              label="Period start"
              value={period.start}
              today={today}
              shortcuts={[
                ["Today", today],
                ["Yesterday", addDays(today, -1)],
              ]}
              onChange={(start) =>
                setPeriod((p) => ({
                  ...p,
                  start,
                  end: p.end < start ? start : p.end,
                }))
              }
            />
            <View style={{ height: 1, backgroundColor: c.line }} />
            <DateField
              label="Period end"
              value={period.end}
              today={today}
              shortcuts={[
                ["Today", today],
                ["Yesterday", addDays(today, -1)],
              ]}
              onChange={(end) => setPeriod((p) => ({ ...p, end }))}
            />
          </View>
          <Txt style={{ color: c.muted, fontSize: 12 }}>
            Spotting can be recorded separately in a daily log.
          </Txt>
        </>
      ) : (
        <>
          <Heading size={27}>{dateLabel(log.date, today)}</Heading>
          <Txt style={{ fontSize: 13, color: c.muted }}>
            What would you like to remember? Everything below is optional.
          </Txt>
          <View style={{ gap: 8 }}>
            <Txt style={{ fontFamily: f.medium }}>Flow</Txt>
            <View style={s.wrap}>
              {logSchema.shape.flow.unwrap().options.map((flow) => (
                <Chip
                  key={flow}
                  label={flow}
                  active={log.flow === flow}
                  onPress={() => patch({ flow })}
                />
              ))}
            </View>
          </View>
          <View style={{ gap: 8 }}>
            <Txt style={{ fontFamily: f.medium }}>Symptoms</Txt>
            <View style={s.wrap}>
              {symptoms.map((symptom) => (
                <Chip
                  key={symptom}
                  label={symptom}
                  active={log.symptoms.includes(symptom)}
                  onPress={() =>
                    patch({
                      symptoms: log.symptoms.includes(symptom)
                        ? log.symptoms.filter((v) => v !== symptom)
                        : [...log.symptoms, symptom],
                    })
                  }
                />
              ))}
            </View>
          </View>
          <View style={{ gap: 8 }}>
            <Txt style={{ fontFamily: f.medium }}>Mood</Txt>
            <InlineOptions
              label="Mood"
              value={log.mood}
              onChange={(mood) => patch({ mood })}
              options={logSchema.shape.mood.unwrap().options.map((value) => ({
                value,
                label: value === "Not logged" ? "Skip" : value,
              }))}
            />
          </View>
          <View style={{ gap: 8 }}>
            <Txt style={{ fontFamily: f.medium }}>Energy</Txt>
            <InlineOptions
              label="Energy"
              value={log.energy}
              onChange={(energy) => patch({ energy })}
              options={logSchema.shape.energy.unwrap().options.map((value) => ({
                value,
                label: value === "Not logged" ? "Skip" : value,
              }))}
            />
          </View>
          <Field
            label="Private note"
            placeholder="Anything else you noticed…"
            value={log.note}
            onChangeText={(note) => patch({ note })}
            multiline
            maxLength={2000}
          />
        </>
      )}
      <View
        style={[
          s.row,
          {
            borderTopWidth: 1,
            borderColor: c.line,
            paddingTop: 16,
            alignItems: "flex-start",
          },
        ]}
      >
        <LockKeyhole size={15} color={c.muted} />
        <Txt style={{ flex: 1, fontSize: 12, color: c.muted, lineHeight: 19 }}>
          Encrypted when you save. Save this entry before locking or leaving the
          app.
        </Txt>
      </View>
    </Workflow>
  );
}

function LockFields({
  legacy = false,
  secret,
  setSecret,
  confirmation,
  setConfirmation,
  existing = false,
  disabled = false,
}: {
  legacy?: boolean;
  secret: string;
  setSecret: (value: string) => void;
  confirmation: string;
  setConfirmation: (value: string) => void;
  existing?: boolean;
  disabled?: boolean;
}) {
  // Old encrypted journals still need their original secret to avoid data loss.
  const oldLock = existing && legacy;
  return (
    <>
      <Field
        label={oldLock ? "Old passphrase" : existing ? "PIN" : "Create a PIN"}
        value={secret}
        onChangeText={setSecret}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType={oldLock ? "default" : "number-pad"}
        maxLength={oldLock ? 200 : 4}
        editable={!disabled}
        placeholder={oldLock ? "Your previous journal lock" : "4 digits"}
      />
      {!existing && (
        <Field
          label="Confirm PIN"
          value={confirmation}
          onChangeText={setConfirmation}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="number-pad"
          maxLength={4}
          editable={!disabled}
        />
      )}
    </>
  );
}
function ChangeJournalLock({
  session,
  data,
  journalBusy,
  begin,
  finish,
}: {
  session: VaultSession;
  data: CycleData;
  journalBusy: boolean;
  begin: () => boolean;
  finish: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [secret, setSecret] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const pending = useRef(false);
  return (
    <View style={[s.card, { gap: 14 }]}>
      <Heading size={21}>Your PIN</Heading>
      <Txt style={{ fontSize: 13, color: c.muted, lineHeight: 20 }}>
        Use four digits to unlock your journal. Changing your PIN keeps all your
        saved dates and notes.
      </Txt>
      {editing && (
        <LockFields
          secret={secret}
          setSecret={setSecret}
          confirmation={confirmation}
          setConfirmation={setConfirmation}
          disabled={busy || journalBusy}
        />
      )}
      {!!message && (
        <Txt accessibilityLiveRegion="polite" style={{ fontSize: 13 }}>
          {message}
        </Txt>
      )}
      <View style={s.wrap}>
        <Button
          small
          label={editing ? (busy ? "Saving…" : "Save PIN") : "Change PIN"}
          disabled={busy || journalBusy}
          onPress={() => {
            if (!editing) {
              setEditing(true);
              setMessage("");
              return;
            }
            if (pending.current) return;
            if (secret !== confirmation) {
              setMessage("The two entries don’t match.");
              return;
            }
            if (!begin()) return;
            pending.current = true;
            setBusy(true);
            setMessage("");
            void session.changeLock!(secret, data)
              .then(() => {
                setSecret("");
                setConfirmation("");
                setEditing(false);
                setMessage("PIN updated. Your records are unchanged.");
              })
              .catch((e) => setMessage(errorMessage(e)))
              .finally(() => {
                pending.current = false;
                setBusy(false);
                finish();
              });
          }}
        />
        {editing && (
          <Button
            small
            variant="ghost"
            label="Cancel"
            disabled={busy || journalBusy}
            onPress={() => {
              setEditing(false);
              setSecret("");
              setConfirmation("");
              setMessage("");
            }}
          />
        )}
      </View>
    </View>
  );
}
