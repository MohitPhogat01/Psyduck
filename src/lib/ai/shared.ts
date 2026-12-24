import { chatContext, type ChatTurn } from "./client";
import { responseSchema } from "./proposals";

// This grants access to the private-circle backend, not to either AI provider.
// It is extractable from an APK. Public distribution needs individual accounts.
export function sharedConnection() {
  const url = process.env.EXPO_PUBLIC_AI_URL;
  const token = process.env.EXPO_PUBLIC_AI_ACCESS_TOKEN;
  return url?.startsWith("https://") && token ? { url, token } : null;
}

export async function askSharedAI(turns: ChatTurn[], signal: AbortSignal) {
  const connection = sharedConnection();
  if (!connection)
    throw new Error("Shared chat is not configured in this build.");
  const response = await fetch(connection.url, {
    method: "POST",
    signal,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${connection.token}`,
    },
    body: JSON.stringify({ turns, context: chatContext() }),
  });
  if (!response.ok) {
    throw new Error(
      response.status === 429
        ? "Psyduck needs a short break. Try again in a minute."
        : response.status === 401
          ? "This app’s shared access has changed. Ask for the latest app version."
          : response.status === 413
            ? "This conversation is full. Start a new chat to continue."
            : "Shared chat is unavailable right now. Please try again shortly.",
    );
  }
  const parsed = responseSchema.safeParse(await response.json());
  if (!parsed.success)
    throw new Error(
      "The response was incomplete. Try again. Nothing was saved.",
    );
  return parsed.data;
}
