import { queueNotifications } from "./notification-queue";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { Platform } from "react-native";
import type { Entry } from "./model";
import { taskReminderPlan, TASK_REMINDER_PREFIX } from "./task-reminder-plan";
export function syncTaskReminders(
  entries: Entry[],
  requestPermission = false,
): Promise<void> {
  const operation = queueNotifications(async () => {
    const plan = taskReminderPlan(entries);
    if (plan.length > 40)
      throw new Error(
        "Keep up to 40 upcoming task reminders. Remove a reminder before adding another.",
      );
    if (Platform.OS === "android")
      await Notifications.setNotificationChannelAsync("task-reminders", {
        name: "Task reminders",
        importance: AndroidImportance.HIGH,
        sound: "default",
      });
    if (requestPermission && plan.length) {
      const existing = await Notifications.getPermissionsAsync();
      if (!(
        existing.granted ||
        (await Notifications.requestPermissionsAsync()).granted
      ))
        throw new Error(
          "Notifications are off. Allow them in phone settings or remove the reminder time.",
        );
    }
    const all = await Notifications.getAllScheduledNotificationsAsync();
    const existing = all.filter((n) =>
      n.identifier.startsWith(TASK_REMINDER_PREFIX),
    );
    if (plan.length && plan.length + all.length - existing.length > 60)
      throw new Error(
        "Too many upcoming reminders on this phone. Reduce your water or medication schedule, then try again.",
      );
    const wanted = new Map(plan.map((p) => [p.id, p]));
    for (const item of existing) {
      const next = wanted.get(item.identifier);
      if (
        !next ||
        item.content.title !== next.title ||
        item.content.data?.at !== next.date.toISOString()
      )
        await Notifications.cancelScheduledNotificationAsync(item.identifier);
      else wanted.delete(item.identifier);
    }
    for (const item of wanted.values())
      await Notifications.scheduleNotificationAsync({
        identifier: item.id,
        content: {
          title: item.title,
          body: "Your task reminder",
          sound: "default",
          data: {
            review: "task",
            entryId: item.entryId,
            at: item.date.toISOString(),
          },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: item.date,
          channelId: "task-reminders",
        },
      });
  });
  return operation;
}
