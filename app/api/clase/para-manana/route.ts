import { z } from "zod";
import { NotEnoughDataError } from "@/lib/ai/analista-manana";
import { aiErrorHint, AiUnavailableError } from "@/lib/ai/client";
import { PLAN_STATUSES, createPlan, updatePlan } from "@/lib/clase/para-manana";

const MAX_NOTES = 6_000;

const patchSchema = z.object({
  id: z.number().int().positive(),
  status: z.enum(PLAN_STATUSES),
  teacherNotes: z.string().trim().max(MAX_NOTES).optional(),
});

const error = (message: string, status: number) => Response.json({ error: message }, { status });

/** POST /api/clase/para-manana → { id, proposal }. Saved as a draft: it never applies on its own. */
export async function POST() {
  try {
    return Response.json(await createPlan());
  } catch (e) {
    // With too little data the answer says so instead of inventing an exercise.
    if (e instanceof NotEnoughDataError) return error(e.message, 422);
    if (e instanceof AiUnavailableError) {
      return error("La IA no está configurada todavía: falta la clave de OpenAI en el servidor.", 503);
    }
    console.error("POST /api/clase/para-manana", e);
    const hint = aiErrorHint(e); // what to change in .env.local, if it is a known configuration error
    if (hint) console.warn(`Analista (para mañana): ${hint}`);
    return error("La IA no ha podido proponer el calentamiento. Puedes volver a intentarlo.", 502);
  }
}

/** PATCH /api/clase/para-manana { id, status, teacherNotes? } → { ok: true }. The teacher's decision. */
export async function PATCH(request: Request) {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return error("El cuerpo de la petición no es JSON válido.", 400);
  }
  const parsed = patchSchema.safeParse(raw);
  if (!parsed.success) return error("Faltan datos de la decisión o no son válidos.", 400);
  const { id, status, teacherNotes } = parsed.data;

  if ((await updatePlan(id, status, teacherNotes)) === "not_found") {
    return error("Esa propuesta para mañana no existe.", 404);
  }
  return Response.json({ ok: true });
}
