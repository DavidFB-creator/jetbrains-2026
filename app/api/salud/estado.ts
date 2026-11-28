import "server-only";
import { aiErrorHint, getAiClient, reasoningParams } from "@/lib/ai/client";
import { dbClient } from "@/lib/db";
import { getExercises, getMisconceptions } from "@/lib/exercises";

/** One minimal call to the model: short, without retries, so the check stays fast. */
const PING_REQUEST = { timeout: 8_000, maxRetries: 0 };

export type IaEstado = {
  configurada: boolean;
  modelo: string | null;
  esfuerzo: string | null;
  // Only with ?ia=1:
  responde?: boolean;
  ms?: number;
  pista?: string;
};

export type Salud = {
  ok: boolean;
  db: string; // "ok" or the error message
  ejercicios: number | string; // how many the loader returns, or its error message
  errores: number | string;
  ia: IaEstado;
};

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** Count of what a loader returns, or its error (e.g. a broken JSON) as text. */
async function count(load: () => Promise<unknown[]>): Promise<number | string> {
  try {
    return (await load()).length;
  } catch (error) {
    return message(error);
  }
}

async function checkDb(): Promise<string> {
  try {
    await dbClient.execute("select 1");
    return "ok";
  } catch (error) {
    return message(error);
  }
}

/**
 * State of each piece for GET /api/salud. Never includes the key: only the model,
 * the effort and, with `pingIa`, whether one minimal call answers and how long it took.
 */
export async function getSalud({ pingIa }: { pingIa: boolean }): Promise<Salud> {
  const ai = getAiClient();
  const ia: IaEstado = {
    configurada: ai !== null,
    modelo: ai?.model ?? (process.env.OPENAI_MODEL || null),
    esfuerzo: ai ? (ai.reasoningEffort ?? "default") : null,
  };

  const [db, ejercicios, errores] = await Promise.all([checkDb(), count(getExercises), count(getMisconceptions)]);

  if (pingIa && ai) {
    const start = performance.now();
    try {
      await ai.client.responses.create(
        { model: ai.model, ...reasoningParams(ai), input: "Responde solo: ok", max_output_tokens: 64 },
        PING_REQUEST,
      );
      ia.responde = true;
    } catch (error) {
      ia.responde = false;
      // Not the raw message: a 401 from OpenAI quotes part of the key.
      const status = (error as { status?: number }).status;
      ia.pista = aiErrorHint(error) ?? `La llamada a OpenAI ha fallado${status ? ` (HTTP ${status})` : ""}.`;
      console.warn(`Salud: ${ia.pista}`);
    }
    ia.ms = Math.round(performance.now() - start);
  }

  const ok =
    db === "ok" &&
    typeof ejercicios === "number" &&
    typeof errores === "number" &&
    ia.configurada &&
    ia.responde !== false;

  return { ok, db, ejercicios, errores, ia };
}
