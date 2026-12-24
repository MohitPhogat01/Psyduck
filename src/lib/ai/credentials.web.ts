import type { AICredentials } from "./credentials";
let credentials: AICredentials | null = null;
export async function readCredentials() {
  return credentials;
}
export async function saveCredentials(value: AICredentials) {
  credentials = { ...value, key: value.key.trim() };
}
export async function removeCredentials() {
  credentials = null;
}
