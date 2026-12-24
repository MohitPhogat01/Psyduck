import { z } from "zod";
import { addDays, dateSchema, dayKey, timeSchema } from "../model";

export const symptoms = [
  "Cramps",
  "Headache",
  "Bloating",
  "Tender breasts",
  "Backache",
  "Fatigue",
] as const;
export const periodSchema = z
  .object({ id: z.string().min(1), start: dateSchema, end: dateSchema })
  .refine(
    (p) => p.end >= p.start && daysBetween(p.start, p.end) <= 90,
    "Check the period’s start and end dates.",
  );
export const logSchema = z.object({
  date: dateSchema,
  flow: z
    .enum(["Not logged", "None", "Spotting", "Light", "Medium", "Heavy"])
    .default("Not logged"),
  symptoms: z.array(z.enum(symptoms)).max(6).default([]),
  mood: z.enum(["Not logged", "Low", "Okay", "Good"]).default("Not logged"),
  energy: z.enum(["Not logged", "Low", "Steady", "High"]).default("Not logged"),
  note: z.string().max(2000).default(""),
});
export const cycleSchema = z
  .object({
    version: z.literal(1),
    periods: z.array(periodSchema).max(300),
    logs: z.array(logSchema).max(4000),
    estimates: z.boolean().default(false),
    reminder: z.boolean().default(false),
    reminderTime: timeSchema.default("20:00"),
  })
  .refine((d) => {
    const sorted = [...d.periods].sort((a, b) =>
      a.start.localeCompare(b.start),
    );
    return (
      new Set(d.periods.map((p) => p.id)).size === d.periods.length &&
      new Set(d.logs.map((l) => l.date)).size === d.logs.length &&
      sorted.every((p, i) => !i || sorted[i - 1].end < p.start)
    );
  }, "Period ranges must not overlap and each day can have only one log.");
export type CycleData = z.infer<typeof cycleSchema>;
export type Period = z.infer<typeof periodSchema>;
export type CycleLog = z.infer<typeof logSchema>;
export const emptyCycle = (): CycleData =>
  cycleSchema.parse({ version: 1, periods: [], logs: [] });
export function daysBetween(a: string, b: string) {
  return Math.round(
    (Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000,
  );
}
const median = (values: number[]) => {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return Math.round(s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2);
};
export function cycleEstimate(data: CycleData) {
  const sorted = [...data.periods]
    .sort((a, b) => a.start.localeCompare(b.start))
    .slice(-7);
  if (sorted.length < 4)
    return {
      reason: "Add at least four period start dates to see estimates.",
      prediction: null,
    };
  const lengths = sorted
    .slice(1)
    .map((p, i) => daysBetween(sorted[i].start, p.start));
  // Conservative display policy, not a diagnosis or fertility algorithm.
  if (
    lengths.some((n) => n < 21 || n > 35) ||
    Math.max(...lengths) - Math.min(...lengths) > 7
  )
    return {
      reason:
        "Recent dates vary too much for useful calendar estimates. Your recorded days are still shown.",
      prediction: null,
    };
  const latest = sorted[sorted.length - 1];
  const length = median(lengths);
  const duration = median(sorted.map((p) => daysBetween(p.start, p.end) + 1));
  if (duration > 10)
    return {
      reason:
        "Recorded period lengths don’t support a useful phase estimate. Your history is still available.",
      prediction: null,
    };
  return {
    reason: "",
    prediction: {
      latest,
      length,
      duration,
      earliest: addDays(latest.start, Math.min(...lengths) - 2),
      latestStart: addDays(latest.start, Math.max(...lengths) + 2),
      next: addDays(latest.start, length),
      ovulation: addDays(latest.start, length - 14),
    },
  };
}
export const phaseStyles = {
  period: { title: "Period", color: "#F0D3CB", ink: "#763C37" },
  follicular: { title: "Follicular", color: "#E3EAD7", ink: "#425336" },
  ovulation: { title: "Around ovulation", color: "#F6E7B4", ink: "#69541D" },
  luteal: { title: "Luteal", color: "#E8E0F0", ink: "#604E71" },
} as const;
export type Phase = keyof typeof phaseStyles;
export function phaseOn(
  date: string,
  data: CycleData,
): { phase: Phase; estimated: boolean } | null {
  if (data.periods.some((p) => date >= p.start && date <= p.end))
    return { phase: "period", estimated: false };
  const log = data.logs.find((l) => l.date === date);
  if (log && ["Light", "Medium", "Heavy"].includes(log.flow))
    return { phase: "period", estimated: false };
  if (!data.estimates) return null;
  const { prediction: p } = cycleEstimate(data);
  if (
    !p ||
    date <= p.latest.end ||
    date > addDays(p.latestStart, p.duration - 1)
  )
    return null;
  if (date >= p.earliest)
    return log?.flow === "None" ? null : { phase: "period", estimated: true };
  if (date < addDays(p.ovulation, -2))
    return { phase: "follicular", estimated: true };
  if (date <= addDays(p.ovulation, 2))
    return { phase: "ovulation", estimated: true };
  return { phase: "luteal", estimated: true };
}
export function savePeriod(data: CycleData, period: Period, today = dayKey()) {
  if (period.start > today || period.end > today)
    throw new Error("Only record period dates that have happened.");
  const next = {
    ...data,
    periods: [...data.periods.filter((p) => p.id !== period.id), period],
  };
  const parsed = cycleSchema.safeParse(next);
  if (!parsed.success)
    throw new Error(
      "Check your dates. Period ranges cannot overlap or exceed 91 days.",
    );
  return parsed.data;
}
export function saveLog(data: CycleData, log: CycleLog, today = dayKey()) {
  if (log.date > today)
    throw new Error("Choose today or an earlier day to log symptoms.");
  return cycleSchema.parse({
    ...data,
    logs: [
      ...data.logs.filter((l) => l.date !== log.date),
      logSchema.parse(log),
    ],
  });
}
