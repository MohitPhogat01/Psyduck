import { Settings } from "./model";
import { notificationPlan, ReminderDestination } from "./notification-plan";
export async function applyReminders(
  settings: Settings,
  _previous?: Settings,
): Promise<string> {
  notificationPlan(settings);
  return "Preferences saved. Notifications run in the mobile app.";
}
export async function sendTestReminder() {
  return "Open the Android or iPhone app to test notifications.";
}
export async function reminderDeviceStatus(): Promise<{
  notifications: boolean;
  exact: boolean;
} | null> {
  return null;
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
  _callback: (response: ReminderResponse) => void,
) {
  return () => {};
}
