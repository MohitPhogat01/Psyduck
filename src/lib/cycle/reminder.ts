import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { Platform } from "react-native";
import { timeSchema } from "../model";
const ID = "psyduck-private-checkin";
export async function setCycleReminder(enabled: boolean, time: string) {
  if (!enabled) {
    await Notifications.cancelScheduledNotificationAsync(ID);
    return;
  }
  timeSchema.parse(time);
  if (Platform.OS === "android")
    await Notifications.setNotificationChannelAsync("private-checkins", {
      name: "Private check-ins",
      importance: AndroidImportance.DEFAULT,
      sound: null,
    });
  const permission = await Notifications.getPermissionsAsync();
  if (
    !permission.granted &&
    !(await Notifications.requestPermissionsAsync()).granted
  )
    throw new Error(
      "Notifications are off. Allow them in your phone settings or keep this reminder paused.",
    );
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  if (scheduled.filter((n) => n.identifier !== ID).length >= 63)
    throw new Error(
      "Your phone’s reminder schedule is full. Pause another reminder first.",
    );
  const [hour, minute] = time.split(":").map(Number);
  await Notifications.scheduleNotificationAsync({
    identifier: ID,
    content: {
      title: "Your check-in reminder",
      body: "A moment for your private journal.",
      sound: false,
      data: { review: "cycle" },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
      channelId: "private-checkins",
      delivery: "bestEffort",
    },
  });
}
