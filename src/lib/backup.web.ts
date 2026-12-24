import { AppState, dayKey, stateSchema } from "./model";
export async function exportBackup(data: AppState) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = `little-place-${dayKey()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export async function importBackup(): Promise<AppState | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.addEventListener("cancel", () => resolve(null));
    input.onchange = async () => {
      try {
        const file = input.files?.[0];
        if (!file) {
          resolve(null);
          return;
        }
        if (file.size > 10 * 1024 * 1024)
          throw new Error("Choose a backup smaller than 10 MB.");
        resolve(stateSchema.parse(JSON.parse(await file.text())));
      } catch {
        reject(
          new Error(
            "That file is not a valid Psyduck backup. Your current data has not changed.",
          ),
        );
      }
    };
    input.click();
  });
}
