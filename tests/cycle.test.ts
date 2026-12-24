import test from "node:test";
import assert from "node:assert/strict";
import { addDays } from "../src/lib/model";
import {
  emptyCycle,
  savePeriod,
  saveLog,
  cycleEstimate,
  phaseOn,
  daysBetween,
  cycleSchema,
} from "../src/lib/cycle/model";
const regular = () => {
  let data = emptyCycle();
  for (const [i, start] of [
    "2026-08-20",
    "2026-09-17",
    "2026-10-15",
    "2026-11-12",
  ].entries())
    data = savePeriod(
      data,
      { id: String(i), start, end: addDays(start, 4) },
      "2026-11-24",
    );
  return { ...data, estimates: true };
};
test("calendar bands distinguish recorded period from uncertain phases", () => {
  const d = regular();
  assert.deepEqual(phaseOn("2026-11-14", d), {
    phase: "period",
    estimated: false,
  });
  assert.deepEqual(phaseOn("2026-11-20", d), {
    phase: "follicular",
    estimated: true,
  });
  assert.deepEqual(phaseOn("2026-11-26", d), {
    phase: "ovulation",
    estimated: true,
  });
  assert.deepEqual(phaseOn("2026-12-01", d), {
    phase: "luteal",
    estimated: true,
  });
  assert.deepEqual(phaseOn("2026-12-10", d), {
    phase: "period",
    estimated: true,
  });
  assert.equal(phaseOn("2027-01-10", d), null);
});
test("no default 28-day cycle, insufficient and variable history suppress estimates", () => {
  assert.equal(cycleEstimate(emptyCycle()).prediction, null);
  const d = regular();
  d.periods[1].start = "2026-09-10";
  assert.equal(cycleEstimate(d).prediction, null);
  assert.equal(phaseOn("2026-11-26", d), null);
  assert.equal(phaseOn("2026-11-26", { ...regular(), estimates: false }), null);
});
test("period edits reject future, overlapping, reversed and impossible dates", () => {
  const d = regular();
  for (const [start, end] of [
    ["2026-11-13", "2026-11-18"],
    ["2026-11-25", "2026-11-26"],
    ["2026-11-24", "2026-11-20"],
    ["2026-02-30", "2026-03-01"],
  ])
    assert.throws(() => savePeriod(d, { id: "new", start, end }, "2026-11-24"));
  const changed = savePeriod(
    d,
    { id: "3", start: "2026-11-12", end: "2026-11-17" },
    "2026-11-24",
  );
  assert.equal(changed.periods.length, 4);
  assert.equal(changed.periods.at(-1)?.end, "2026-11-17");
});
test("explicit no-bleeding logs override predicted bleeding without changing period records", () => {
  const d = saveLog(
    regular(),
    {
      date: "2026-12-10",
      flow: "None",
      symptoms: [],
      mood: "Not logged",
      energy: "Not logged",
      note: "",
    },
    "2026-12-10",
  );
  assert.equal(phaseOn("2026-12-10", d), null);
  assert.equal(d.periods.length, 4);
  assert.throws(() =>
    saveLog(d, { ...d.logs[0], date: "2026-12-11" }, "2026-12-10"),
  );
});
test("symptom-only and spotting logs do not invent a new period", () => {
  const d = saveLog(
    emptyCycle(),
    {
      date: "2026-11-24",
      flow: "Spotting",
      symptoms: ["Cramps"],
      mood: "Low",
      energy: "Low",
      note: "",
    },
    "2026-11-24",
  );
  assert.equal(d.periods.length, 0);
  assert.equal(phaseOn("2026-11-24", d), null);
  assert.equal(
    cycleSchema.safeParse({ ...d, logs: [...d.logs, ...d.logs] }).success,
    false,
  );
});
test("cycle interval math is calendar based across leap day and daylight savings", () => {
  assert.equal(daysBetween("2024-02-28", "2024-03-01"), 2);
  assert.equal(daysBetween("2026-03-07", "2026-03-09"), 2);
});
