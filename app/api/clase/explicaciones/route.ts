import { z } from "zod";
import { ExplanationsError } from "@/lib/ai/analista";
import { aiErrorHint, AiUnavailableError } from "@/lib/ai/client";
import { UnknownMisconceptionError, chooseExplanation, createExplanation } from "@/lib/clase/explicaciones";
import { MISCONCEPTION_IDS } from "@/lib/types";

const MAX_EDITED_TEXT = 4_000;

const postSchema = z.object({ category: z.enum(MISCONCEPTION_IDS) });
const patchSchema = z.object({
  id: z.number().int().positive(),
  chosenIndex: z.number().int().min(0),
  editedText: z.string().trim().min(1).max(MAX_EDITED_TEXT).optional(),
});

const error = (message: string, status: number) => Response.json({ error: message }, { status });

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
  if (!parsed.success) return error("Falta el error típico o no es uno de la lista.", 400);

  try {
    return Response.json(await createExplanation(parsed.data.category));
  } catch (e) {
    if (e instanceof UnknownMisconceptionError) return error(e.message, 400);
    if (e instanceof AiUnavailableError) {
      return error("La IA no está configurada todavía: falta la clave de OpenAI en el servidor.", 503);
    }
    console.error("POST /api/clase/explicaciones", e);
    const hint = aiErrorHint(e); // what to change in .env.local, if it is a known configuration error
    if (hint) console.warn(`Analista (explicaciones): ${hint}`);
    const detail = e instanceof ExplanationsError ? ` ${e.message}` : "";
    return error(`La IA no ha podido proponer explicaciones.${detail} Puedes volver a intentarlo.`, 502);
  }
}

/** PATCH /api/clase/explicaciones { id, chosenIndex, editedText? } → { ok: true }. The teacher's choice. */
export async function PATCH(request: Request) {
  const parsed = patchSchema.safeParse(await readJson(request));
  if (!parsed.success) return error("Faltan datos de la elección o no son válidos.", 400);
  const { id, chosenIndex, editedText } = parsed.data;

  const result = await chooseExplanation(id, chosenIndex, editedText);
  if (result === "not_found") return error("Esa propuesta de explicaciones no existe.", 404);
  if (result === "bad_index") return error("Esa opción no existe en la propuesta.", 400);
  return Response.json({ ok: true });
}
