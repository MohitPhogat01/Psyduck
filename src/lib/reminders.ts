import { queueNotifications } from "./notification-queue";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { Platform } from "react-native";
import { Settings, defaultSettings, dayKey } from "./model";
import {
  notificationPlan,
  NotificationPlan,
  ReminderDestination,
  replaceNotificationPlan,
  addedNotifications,
} from "./notification-plan";

Notifications.setNotificationHandler({
  handleNotification: async (notification) => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: ["medication", "water", "task"].includes(
      String(notification.request.content.data?.review),
    ),
    shouldSetBadge: false,
  }),
});
async function channels() {
  await Notifications.setNotificationCategoryAsync("medication-actions", [
    {
      identifier: "med-taken",
      buttonTitle: "Taken",
      options: { opensAppToForeground: true },
    },
    {
      identifier: "med-skip",
      buttonTitle: "Skip",
      options: { opensAppToForeground: true },
    },
  ]);
  await Notifications.setNotificationCategoryAsync("water-actions", [
    {
      identifier: "water-snooze",
      buttonTitle: "Snooze 10 min",
      options: { opensAppToForeground: true },
    },
    {
      identifier: "water-pause",
      buttonTitle: "Pause for today",
      options: { opensAppToForeground: true },
    },
  ]);
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync("gentle-reminders", {
    name: "Daily reminders",
    importance: AndroidImportance.DEFAULT,
    sound: null,
  });
  for (const [id, name] of [
    ["medication-reminders", "Medication reminders"],
    ["water-reminders", "Water reminders"],
  ]) {
    await Notifications.setNotificationChannelAsync(id, {
      name,
      importance: AndroidImportance.HIGH,
      sound: "default",
    });
  }
}
async function notificationPermission() {
  await channels();
  const existing = await Notifications.getPermissionsAsync();
  if (!(
    existing.granted || (await Notifications.requestPermissionsAsync()).granted
  )) {
    throw new Error(
      "Notifications are off. Allow notifications in your phone settings, or save this reminder paused.",
    );
  }
}
async function schedule(plan: NotificationPlan) {
  const channelId =
    plan.kind === "medication"
      ? "medication-reminders"
      : plan.kind === "water"
        ? "water-reminders"
        : "gentle-reminders";
  const time = {
    hour: plan.hour,
    minute: plan.minute,
    channelId,
    delivery:
      plan.kind === "medication"
        ? ("alarmClock" as const)
        : ("bestEffort" as const),
  };
  await Notifications.scheduleNotificationAsync({
    identifier: plan.id,
    content: {
      categoryIdentifier:
        plan.kind === "medication"
          ? "medication-actions"
          : plan.kind === "water"
            ? "water-actions"
            : undefined,
      title: plan.title,
      body: plan.body,
      data: {
        review: plan.kind,
        scheduledTime: plan.scheduledTime || "",
        ...(plan.medicationId ? { medicationId: plan.medicationId } : {}),
      },
      sound: plan.sound ? "default" : false,
    },
    trigger: plan.date
      ? {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: new Date(plan.date),
          channelId,
        }
      : plan.weekday === undefined
        ? { ...time, type: Notifications.SchedulableTriggerInputTypes.DAILY }
        : {
            ...time,
            type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
            weekday: plan.weekday,
          },
  });
}
export function applyReminders(
  settings: Settings,
  previous: Settings = defaultSettings,
): Promise<string> {
  const operation = queueNotifications(async () => {
    const next = notificationPlan(settings);
    const prior = notificationPlan(previous);
    const additions = addedNotifications(next, prior);
    await channels();
    // Pausing/removing reminders must remain possible after permissions are revoked.
    const waterPreferencesChanged =
      JSON.stringify(settings.water) !== JSON.stringify(previous.water);
    if (additions.some((p) => p.kind !== "water" || waterPreferencesChanged))
      await notificationPermission();
    if (
      Platform.OS === "android" &&
      additions.some((p) => p.kind === "medication")
    ) {
      const permission = await Notifications.getExactAlarmPermissionsAsync();
      if (!(
        permission.granted ||
        (await Notifications.requestExactAlarmPermissionsAsync()).granted
      )) {
        throw new Error(
          "Allow Alarms & reminders on your phone for medication times, then save again. You can also save this reminder paused.",
        );
      }
    }
    const otherReminders = (
      await Notifications.getAllScheduledNotificationsAsync()
    ).filter((n) => !n.identifier.startsWith("little-place-"));
    if (additions.length && next.length + otherReminders.length > 60)
      throw new Error(
        "Too many upcoming reminders on this phone. Reduce your task or health reminder schedule, then try again.",
      );
    await replaceNotificationPlan(next, prior, {
      clear: async () => {
        const existing =
          await Notifications.getAllScheduledNotificationsAsync();
        for (const request of existing.filter((n) =>
          n.identifier.startsWith("little-place-"),
        )) {
          await Notifications.cancelScheduledNotificationAsync(
            request.identifier,
          );
        }
      },
      schedule,
    });
    return next.length
      ? "Your reminders are scheduled on this device."
      : "Your reminder preferences are saved.";
  });
  return operation;
}
export async function sendTestReminder() {
  await notificationPermission();
  await Notifications.scheduleNotificationAsync({
    identifier: "little-place-test",
    content: {
      title: "Your reminder test",
      body: "Medication and water reminders can notify you here.",
      sound: "default",
      data: { review: "water" },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 5,
      channelId: "water-reminders",
    },
  });
  return "Test notification scheduled for 5 seconds from now.";
}
export async function reminderDeviceStatus() {
  const permissions = await Notifications.getPermissionsAsync();
  const exact =
    Platform.OS !== "android" ||
    (await Notifications.getExactAlarmPermissionsAsync()).granted;
  return { notifications: permissions.granted, exact };
}
export type ReminderResponse = {
  kind: ReminderDestination | "cycle" | "task";
  entryId: string;
  action: string;
  medicationId: string;
  time: string;
  day: string;
};
export function listenForReminder(
  callback: (response: ReminderResponse) => void,
) {
  const handled = new Set<string>();
  const handle = (response: Notifications.NotificationResponse) => {
    const identity = `${response.notification.request.identifier}|${response.notification.date}|${response.actionIdentifier}`;
    if (handled.has(identity)) return;
    handled.add(identity);
    const kind = response.notification.request.content.data?.review;
    if (
      kind === "checkin" ||
      kind === "review" ||
      kind === "medication" ||
      kind === "water" ||
      kind === "task" ||
      kind === "cycle"
    )
      callback({
        kind,
        entryId: String(
          response.notification.request.content.data?.entryId || "",
        ),
        action: response.actionIdentifier,
        medicationId: String(
          response.notification.request.content.data?.medicationId || "",
        ),
        time: String(
          response.notification.request.content.data?.scheduledTime || "",
        ),
        day: dayKey(new Date(response.notification.date)),
      });
  };
  const sub = Notifications.addNotificationResponseReceivedListener(
    (response) => {
      handle(response);
      void Notifications.clearLastNotificationResponseAsync();
    },
  );
  Notifications.getLastNotificationResponseAsync()
    .then((response) => {
      if (response) {
        handle(response);
        void Notifications.clearLastNotificationResponseAsync();
      }
    })
    .catch(() => {});
  return () => sub.remove();
}
