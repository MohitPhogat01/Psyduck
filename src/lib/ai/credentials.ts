import * as SecureStore from "expo-secure-store";
import { z } from "zod";
export const credentialsSchema = z.object({
  provider: z.enum(["groq", "gemini"]),
  key: z.string().trim().min(10).max(500),
});
export type AICredentials = z.infer<typeof credentialsSchema>;
const KEY = "psyduck.ai.credentials.v1";
export async function readCredentials(): Promise<AICredentials | null> {
  const raw = await SecureStore.getItemAsync(KEY);
  return raw ? credentialsSchema.parse(JSON.parse(raw)) : null;
}
export async function saveCredentials(value: AICredentials) {
  await SecureStore.setItemAsync(
    KEY,
    JSON.stringify(credentialsSchema.parse(value)),
    { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY },
  );
}
export async function removeCredentials() {
  await SecureStore.deleteItemAsync(KEY);
}
