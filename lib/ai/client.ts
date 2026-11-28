import "server-only";
import OpenAI from "openai";

export type AiClient = { client: OpenAI; model: string };

let cached: AiClient | undefined;

/**
 * OpenAI client for the product's AI (Tutor, Diagnosticador, Analista), server only.
 * Returns `null` when OPENAI_API_KEY or OPENAI_MODEL is missing in .env.local:
 * callers must then degrade (for example, `diagnosis: null`) instead of failing.
 */
export function getAiClient(): AiClient | null {
  const apiKey = process.env.OPENAI_API_KEY;
  const model = process.env.OPENAI_MODEL;
  if (!apiKey || !model) return null;
  cached ??= { client: new OpenAI({ apiKey, timeout: 20_000, maxRetries: 1 }), model };
  return cached;
}

export class AiUnavailableError extends Error {
  constructor() {
    super("La IA no está configurada: faltan OPENAI_API_KEY u OPENAI_MODEL en .env.local.");
    this.name = "AiUnavailableError";
  }
}
