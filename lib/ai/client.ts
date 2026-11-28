import "server-only";
import OpenAI from "openai";
import type { ReasoningEffort } from "openai/resources/shared";

export type AiClient = {
  client: OpenAI;
  model: string;
  /** `undefined` = don't send `reasoning` (the model's default, or a non-reasoning model). */
  reasoningEffort?: Exclude<ReasoningEffort, null>;
};

const EFFORTS = ["none", "minimal", "low", "medium", "high", "xhigh", "max"] as const;

/**
 * OPENAI_REASONING_EFFORT (optional). Default `low`: short classifications and
 * hints don't need long reasoning, and the student is waiting for the answer.
 * `default` omits the parameter (needed for non-reasoning models such as gpt-4.1-mini).
 */
function reasoningEffortFromEnv(): AiClient["reasoningEffort"] {
  const value = process.env.OPENAI_REASONING_EFFORT?.trim().toLowerCase() || "low";
  if (value === "default") return undefined;
  return (EFFORTS as readonly string[]).includes(value) ? (value as AiClient["reasoningEffort"]) : "low";
}

/** Extra params for `responses.create`: `{ reasoning: { effort } }`, or nothing. */
export function reasoningParams(ai: AiClient) {
  return ai.reasoningEffort ? { reasoning: { effort: ai.reasoningEffort } } : {};
}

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
  cached ??= {
    client: new OpenAI({ apiKey, timeout: 20_000, maxRetries: 1 }),
    model,
    reasoningEffort: reasoningEffortFromEnv(),
  };
  return cached;
}

export class AiUnavailableError extends Error {
  constructor() {
    super("La IA no está configurada: faltan OPENAI_API_KEY u OPENAI_MODEL en .env.local.");
    this.name = "AiUnavailableError";
  }
}
