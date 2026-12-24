import { dayKey, type Entry } from "./model";

export type DayPhase = "morning" | "afternoon" | "dusk" | "night";
export function dayPhase(hour: number): DayPhase {
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 20) return "dusk";
  return "night";
}
export const roomPalettes = {
  morning: {
    sky: "#EAEEDC",
    horizon: "#FFF0C6",
    hill: "#B7CBA8",
    foreground: "#8FA782",
    wall: "#F8ECCD",
    line: "#E7D7AF",
    text: "#354532",
    muted: "#62674E",
    dark: false,
    label: "Morning",
    greeting: "Good morning",
  },
  afternoon: {
    sky: "#E2EADF",
    horizon: "#F9E3AD",
    hill: "#ADC3A1",
    foreground: "#819B78",
    wall: "#F3E5C5",
    line: "#DECCA2",
    text: "#304835",
    muted: "#596A52",
    dark: false,
    label: "Afternoon",
    greeting: "Good afternoon",
  },
  dusk: {
    sky: "#DDC4C5",
    horizon: "#F4C597",
    hill: "#B4A8AC",
    foreground: "#8F9395",
    wall: "#71574A",
    line: "#8B6B56",
    text: "#FFF5E6",
    muted: "#F0D9C3",
    dark: true,
    label: "Evening",
    greeting: "Good evening",
  },
  night: {
    sky: "#343E55",
    horizon: "#69738A",
    hill: "#536477",
    foreground: "#3E5264",
    wall: "#303B3B",
    line: "#4B5650",
    text: "#FAF4E7",
    muted: "#D0DBD2",
    dark: true,
    label: "Night",
    greeting: "Good evening",
  },
} as const;

// Pending overdue and undated tasks belong to Today, too. Old completed work
// must not turn an otherwise empty day into a celebration.
export function dayIsComplete(entries: Entry[], today: string) {
  const eligible = entries.filter(
    (e) => e.kind === "task" && (!e.due || e.due <= today),
  );
  const hasCompletion = eligible.some(
    (e) =>
      e.done &&
      (!e.due || e.due === today || dayKey(new Date(e.updatedAt)) === today),
  );
  return hasCompletion && eligible.every((e) => e.done);
}
