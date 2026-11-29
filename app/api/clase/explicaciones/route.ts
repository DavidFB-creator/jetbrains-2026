import { z } from "zod";
import { ExplanationsError } from "@/lib/ai/analista";
import { aiErrorHint, AiUnavailableError } from "@/lib/ai/client";
import { UnknownMisconceptionError, chooseExplanation, createExplanation } from "@/lib/clase/explicaciones";
import { MISCONCEPTION_IDS } from "@/lib/types";
import { jsonErrorT } from "@/lib/i18n/servidor";
import type { Clave } from "@/lib/i18n/tipos";

const MAX_EDITED_TEXT = 4_000;

const postSchema = z.object({ category: z.enum(MISCONCEPTION_IDS) });
const patchSchema = z.object({
  id: z.number().int().positive(),
  chosenIndex: z.number().int().min(0),
  editedText: z.string().trim().min(1).max(MAX_EDITED_TEXT).optional(),
});

async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

/** POST /api/clase/explicaciones { category } → { id, options }. Nothing is chosen yet. */
export async function POST(request: Request) {
  const parsed = postSchema.safeParse(await readJson(request));
  if (!parsed.success) return jsonErrorT("profesor.api.faltaError", 400);

  try {
    return Response.json(await createExplanation(parsed.data.category));
  } catch (e) {
    if (e instanceof UnknownMisconceptionError) return jsonErrorT(e.message as Clave, 400);
    if (e instanceof AiUnavailableError) {
      return jsonErrorT("profesor.api.sinIa", 503);
    }
    console.error("POST /api/clase/explicaciones", e);
    const hint = aiErrorHint(e); // what to change in .env.local, if it is a known configuration error
    if (hint) console.warn(`Analista (explicaciones): ${hint}`);
    const detail = e instanceof ExplanationsError ? ` ${e.message}` : "";
    return jsonErrorT((`La IA no ha podido proponer explicaciones.${detail} Puedes volver a intentarlo.`) as Clave, 502);
  }
}

/** PATCH /api/clase/explicaciones { id, chosenIndex, editedText? } → { ok: true }. The teacher's choice. */
export async function PATCH(request: Request) {
  const parsed = patchSchema.safeParse(await readJson(request));
  if (!parsed.success) return jsonErrorT("profesor.api.eleccion", 400);
  const { id, chosenIndex, editedText } = parsed.data;

  const result = await chooseExplanation(id, chosenIndex, editedText);
  if (result === "not_found") return jsonErrorT("profesor.api.propuestaExplicaciones", 404);
  if (result === "bad_index") return jsonErrorT("profesor.api.opcion", 400);
  return Response.json({ ok: true });
}
