import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import * as DocumentPicker from "expo-document-picker";
import { AppState, dayKey, stateSchema } from "./model";
export async function exportBackup(data: AppState) {
  const file = new File(Paths.cache, `little-place-${dayKey()}.json`);
  file.create({ overwrite: true });
  file.write(JSON.stringify(data, null, 2));
  if (!(await Sharing.isAvailableAsync()))
    throw new Error("File sharing is unavailable on this device.");
  await Sharing.shareAsync(file.uri, {
    mimeType: "application/json",
    dialogTitle: "Save your Psyduck backup",
  });
}
export async function importBackup(): Promise<AppState | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ["application/json", "text/plain"],
    copyToCacheDirectory: true,
  });
  if (result.canceled) return null;
  const file = new File(result.assets[0].uri);
  if (file.size > 10 * 1024 * 1024)
    throw new Error("Choose a backup smaller than 10 MB.");
  return stateSchema.parse(JSON.parse(await file.text()));
}
