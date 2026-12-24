// All notification writers share one queue so independent reminder screens cannot
// race the device's pending-notification limit or replace each other's schedules.
let pending: Promise<unknown> = Promise.resolve();
export function queueNotifications<T>(operation: () => Promise<T>): Promise<T> {
  const next = pending.catch(() => {}).then(operation);
  pending = next;
  return next;
}
