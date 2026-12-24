import { addDays, dayKey } from "../model";
import { cycleSchema, type CycleData } from "./model";

/** Fictional dates relative to today; never persisted to the private vault. */
export function demoCycle(today = dayKey()): CycleData {
  const latest = addDays(today, -12);
  return cycleSchema.parse({
    version: 1,
    estimates: true,
    periods: [4, 3, 2, 1, 0].map((offset) => {
      const start = addDays(latest, -28 * offset);
      return { id: `demo-period-${offset}`, start, end: addDays(start, 4) };
    }),
    logs: [
      {
        date: latest,
        flow: "Medium",
        symptoms: ["Cramps", "Fatigue"],
        mood: "Okay",
        energy: "Low",
        note: "Sample note: a quiet evening and an early night.",
      },
      {
        date: addDays(latest, 2),
        flow: "Light",
        symptoms: ["Bloating"],
        mood: "Okay",
        energy: "Steady",
        note: "Sample note: took a short walk.",
      },
      {
        date: addDays(latest, 4),
        flow: "Light",
        symptoms: [],
        mood: "Good",
        energy: "Steady",
      },
      {
        date: addDays(today, -2),
        flow: "None",
        symptoms: [],
        mood: "Good",
        energy: "High",
        note: "Sample note: felt rested today.",
      },
      {
        date: today,
        flow: "Not logged",
        symptoms: [],
        mood: "Good",
        energy: "Steady",
        note: "Sample note: a little time to check in.",
      },
    ],
  });
}
