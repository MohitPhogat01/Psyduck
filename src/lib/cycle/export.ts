import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import type { CycleData } from "./model";
export async function exportCycle(data: CycleData) {
  if (!(await Sharing.isAvailableAsync()))
    throw new Error("Sharing is unavailable on this device.");
  const file = new File(Paths.cache, "my-cycle-history.json");
  file.create({ overwrite: true });
  file.write(
    JSON.stringify({ periods: data.periods, logs: data.logs }, null, 2),
  );
  try {
    await Sharing.shareAsync(file.uri, {
      mimeType: "application/json",
      dialogTitle: "Export private cycle history",
    });
  } finally {
    if (file.exists) file.delete();
  }
}
