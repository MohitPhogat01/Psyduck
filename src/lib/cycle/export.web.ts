import type { CycleData } from "./model";
export async function exportCycle(data: CycleData) {
  const url = URL.createObjectURL(
    new Blob(
      [JSON.stringify({ periods: data.periods, logs: data.logs }, null, 2)],
      { type: "application/json" },
    ),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "my-cycle-history.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
