// Server-only: imported exclusively by the +api route and backend tests.
import { z } from "zod";
import { askAI, ProviderError } from "../lib/ai/client";
import { dateSchema, timeSchema } from "../lib/model";

const inputSchema = z
  .object({
    turns: z
      .array(
        z
          .object({
            role: z.enum(["user", "assistant"]),
            content: z.string().trim().min(1).max(32000),
          })
          .strict(),
      )
      .min(1)
      .max(20)
      .refine(
        (turns) =>
          turns.every(
            (turn, index) => turn.role === (index % 2 ? "assistant" : "user"),
          ) && turns.at(-1)?.role === "user",
      ),
    context: z
      .object({
        date: dateSchema,
        time: timeSchema,
        timezone: z
          .string()
          .min(1)
          .max(100)
          .refine((value) => {
            try {
              new Intl.DateTimeFormat("en", { timeZone: value });
              return true;
            } catch {
              return false;
            }
          }),
      })
      .strict(),
  })
  .strict();

type BackendConfig = { token?: string; groq?: string; gemini?: string };
const MAX_BYTES = 96000;
const headers = {
  "Cache-Control": "no-store",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
  "X-Content-Type-Options": "nosniff",
};
const reply = (body: unknown, status = 200) =>
  Response.json(body, { status, headers });

async function readBody(request: Request) {
  if (Number(request.headers.get("content-length")) > MAX_BYTES)
    throw new Error("large");
  const reader = request.body?.getReader();
  if (!reader) throw new Error("empty");
  const decoder = new TextDecoder();
  let size = 0,
    body = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) {
        await reader.cancel();
        throw new Error("large");
      }
      body += decoder.decode(value, { stream: true });
    }
    return JSON.parse(body + decoder.decode());
  } finally {
    reader.releaseLock();
  }
}

async function matchesToken(received: string, expected: string) {
  const encoder = new TextEncoder();
  const [left, right] = await Promise.all(
    [received, expected].map((value) =>
      crypto.subtle.digest("SHA-256", encoder.encode(value)),
    ),
  );
  const a = new Uint8Array(left),
    b = new Uint8Array(right);
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a[i] ^ b[i];
  return difference === 0;
}

export function createAIHandler(config: () => BackendConfig, provider = askAI) {
  // Best-effort per-instance burst protection, not a durable spending cap.
  let windowStart = 0,
    requests = 0,
    active = 0;
  return async (request: Request): Promise<Response> => {
    if (request.method === "OPTIONS")
      return new Response(null, { status: 204, headers });
    if (request.method !== "POST")
      return reply({ error: "Method not allowed" }, 405);
    const settings = config();
    if (
      !settings.token ||
      settings.token.length < 32 ||
      !(settings.groq || settings.gemini)
    )
      return reply({ error: "Chat unavailable" }, 503);
    const authorization = request.headers.get("authorization") || "";
    if (
      authorization.length > 512 ||
      !(await matchesToken(authorization, `Bearer ${settings.token}`))
    )
      return reply({ error: "Unauthorized" }, 401);
    if (!request.headers.get("content-type")?.startsWith("application/json"))
      return reply({ error: "JSON required" }, 415);
    const now = Date.now();
    if (now - windowStart >= 60000) {
      windowStart = now;
      requests = 0;
    }
    if (requests >= 20 || active >= 3)
      return reply({ error: "Please try again shortly" }, 429);
    requests++;
    active++;
    try {
      let body: unknown;
      try {
        body = await readBody(request);
      } catch (error) {
        return reply(
          { error: "Invalid request" },
          error instanceof Error && error.message === "large" ? 413 : 400,
        );
      }
      const parsed = inputSchema.safeParse(body);
      if (!parsed.success) return reply({ error: "Invalid request" }, 400);
      const { turns, context } = parsed.data;
      const providers = [
        ...(settings.groq
          ? [{ provider: "groq" as const, key: settings.groq }]
          : []),
        ...(settings.gemini
          ? [{ provider: "gemini" as const, key: settings.gemini }]
          : []),
      ];
      // Keep the entire request below the client's 45-second timeout.
      for (let index = 0; index < providers.length; index++) {
        try {
          const signal = AbortSignal.any([
            request.signal,
            AbortSignal.timeout(18000),
          ]);
          const result = await provider(
            providers[index],
            turns,
            signal,
            context,
          );
          return reply(result);
        } catch (error) {
          if (request.signal.aborted)
            return reply({ error: "Request stopped" }, 499);
          if (index === providers.length - 1)
            return reply(
              { error: "Chat temporarily unavailable" },
              error instanceof ProviderError && error.status === 429
                ? 429
                : 503,
            );
        }
      }
      return reply({ error: "Chat unavailable" }, 503);
    } finally {
      active--;
    }
  };
}
