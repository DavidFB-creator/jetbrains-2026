import "server-only";
import OpenAI from "openai";
import type { ReasoningEffort } from "openai/resources/shared";

export type AiClient = {
  client: OpenAI;
  model: string;
  /** `undefined` = don't send `reasoning` (the model's default, or a non-reasoning model). */
  reasoningEffort?: Exclude<ReasoningEffort, null>;
};

export const EFFORTS = ["none", "minimal", "low", "medium", "high", "xhigh", "max"] as const;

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

/**
 * What to change in .env.local for the configuration errors we know, or `null`.
 * Matched on the real OpenAI errors: 400 with param `reasoning.effort`
 * (model without reasoning), `model_not_found` (403 no access, 404 no such
 * model) and 401 (key rejected).
 */
export function aiErrorHint(error: unknown): string | null {
  if (!(error instanceof OpenAI.APIError)) return null;
  const model = process.env.OPENAI_MODEL ?? "(sin OPENAI_MODEL)";
  if (error.status === 400 && error.param?.startsWith("reasoning")) {
    return `El modelo ${model} no admite esfuerzo de razonamiento: pon OPENAI_REASONING_EFFORT=default en .env.local.`;
  }
  if (error.code === "model_not_found") {
    return `La clave no tiene acceso al modelo ${model}: cambia OPENAI_MODEL en .env.local por uno disponible.`;
  }
  if (error.status === 401) return "OpenAI rechaza la clave: revisa OPENAI_API_KEY en .env.local.";
  return null;
}

export class AiUnavailableError extends Error {
  constructor() {
    super("La IA no está configurada: faltan OPENAI_API_KEY u OPENAI_MODEL en .env.local.");
    this.name = "AiUnavailableError";
  }
}
