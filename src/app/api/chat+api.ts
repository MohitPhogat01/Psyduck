import { createAIHandler } from "../../server/ai";

const handle = createAIHandler(() => ({
  token: process.env.AI_ACCESS_TOKEN,
  groq: process.env.GROQ_API_KEY,
  gemini: process.env.GEMINI_API_KEY,
}));

export const POST = handle;
export const OPTIONS = handle;
