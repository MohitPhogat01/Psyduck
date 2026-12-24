import AsyncStorage from "@react-native-async-storage/async-storage";
import { z } from "zod";
import { Entry, entrySchema } from "./model";

// Drafts deliberately allow an empty title and incomplete fields; saved entries do not.
const schema = z.object({
  entry: entrySchema.extend({
    title: z.string().max(160),
    due: z.string().max(10),
    progress: z.number(),
    subtasks: z
      .array(
        z.object({
          id: z.string(),
          title: z.string().max(160),
          done: z.boolean(),
        }),
      )
      .max(100)
      .default([]),
  }),
  baseUpdatedAt: z.string(),
});
type Draft = z.infer<typeof schema>;
const queues = new Map<string, Promise<void>>();
const keyFor = (key: string) => `little-place:draft:v1:${key}`;
export async function readDraft(
  key: string,
  baseUpdatedAt: string,
): Promise<Entry | null> {
  await queues.get(key)?.catch(() => {});
  const raw = await AsyncStorage.getItem(keyFor(key));
  if (!raw) return null;
  const value = schema.safeParse(JSON.parse(raw));
  return value.success && value.data.baseUpdatedAt === baseUpdatedAt
    ? value.data.entry
    : null;
}
export function writeDraft(key: string, draft: Draft) {
  const previous = queues.get(key) || Promise.resolve();
  const next = previous
    .catch(() => {})
    .then(() => AsyncStorage.setItem(keyFor(key), JSON.stringify(draft)));
  queues.set(key, next);
  void next
    .finally(() => {
      if (queues.get(key) === next) queues.delete(key);
    })
    .catch(() => {});
  return next;
}
export function clearDraft(key: string) {
  const next = (queues.get(key) || Promise.resolve())
    .catch(() => {})
    .then(() => AsyncStorage.removeItem(keyFor(key)));
  queues.set(key, next);
  void next
    .finally(() => {
      if (queues.get(key) === next) queues.delete(key);
    })
    .catch(() => {});
  return next;
}
