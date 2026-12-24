import { z } from "zod";
import {
  dateSchema,
  timeSchema,
  weekdaysSchema,
  waterSchema,
  makeEntry,
  medicationSchema,
  dayKey,
} from "../model";
import { formatLocation } from "../locations";

export const proposalSchema = z.object({
  kind: z.enum([
    "task",
    "thing",
    "note",
    "wish",
    "goal",
    "medication",
    "water",
  ]),
  title: z.string().trim().min(1).max(120),
  note: z.string().max(4000).default(""),
  location: z.string().max(300).default(""),
  category: z.string().max(80).default("Personal"),
  due: z.union([dateSchema, z.literal("")]).default(""),
  time: z.union([timeSchema, z.literal("")]).default(""),
  repeat: z.enum(["none", "daily", "weekly"]).default("none"),
  price: z.string().max(50).default(""),
  url: z
    .string()
    .max(2000)
    .refine((v) => !v || /^https?:\/\/\S+$/i.test(v))
    .default(""),
  medicines: z.string().max(500).default(""),
  times: z.array(timeSchema).max(8).default([]),
  days: weekdaysSchema,
  waterStart: z.union([timeSchema, z.literal("")]).default(""),
  waterEnd: z.union([timeSchema, z.literal("")]).default(""),
  waterInterval: z.number().int().min(30).max(240).default(120),
});
export type Proposal = z.infer<typeof proposalSchema>;
export const responseSchema = z.object({
  reply: z.string().trim().min(1).max(1200),
  proposals: z.array(proposalSchema).max(6),
});
export type AIResponse = z.infer<typeof responseSchema>;
export function validateProposal(value: Proposal, now = new Date()): Proposal {
  const p = proposalSchema.parse(value);
  if (p.kind === "thing" && !formatLocation(p.location))
    throw new Error("Add the place where this item is kept.");
  if (p.time && p.kind !== "task")
    throw new Error(
      "Timed entry reminders are available for tasks. Use Medication or Water for health reminders.",
    );
  if (p.kind === "task" && p.time) {
    const at = new Date(`${p.due}T${p.time}:00`);
    if (!p.due || !Number.isFinite(at.getTime()) || at <= now)
      throw new Error("Choose a future date and time for the task reminder.");
    if (
      dayKey(at) !== p.due ||
      `${String(at.getHours()).padStart(2, "0")}:${String(at.getMinutes()).padStart(2, "0")}` !==
        p.time
    )
      throw new Error(
        "This time does not exist on that date. Choose another time.",
      );
  }
  if ((p.kind === "medication" || p.kind === "water") && p.due)
    throw new Error(
      "Health reminders use repeating weekdays, not a start date. Clarify the schedule in chat before saving.",
    );
  if (p.kind === "medication")
    medicationSchema.parse({
      id: "preview",
      name: p.title,
      medicines: [p.medicines, p.note].filter(Boolean).join("\n"),
      times: p.times,
      days: p.days,
    });
  if (p.kind === "water")
    waterSchema.parse({
      enabled: true,
      start: p.waterStart,
      end: p.waterEnd,
      interval: p.waterInterval,
      days: p.days,
    });
  return p;
}
export function proposalEntry(p: Proposal) {
  if (p.kind === "medication" || p.kind === "water")
    throw new Error("Use reminder settings for this entry.");
  return makeEntry(p.kind, {
    title: p.title,
    note: p.note,
    location: formatLocation(p.location),
    category: p.category,
    due: p.due,
    reminderTime: p.time,
    repeat: p.repeat,
    price: p.price,
    url: p.url,
  });
}
export const destinations = {
  task: "Today · Tasks",
  thing: "My things",
  note: "Saved · Notes",
  wish: "Saved · Wishlist",
  goal: "Plans · Goals",
  medication: "Medication reminders",
  water: "Water reminders",
} as const;
