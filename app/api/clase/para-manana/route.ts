import { z } from "zod";
import { NotEnoughDataError } from "@/lib/ai/analista-manana";
import { aiErrorHint, AiUnavailableError } from "@/lib/ai/client";
import { PLAN_STATUSES, createPlan, updatePlan } from "@/lib/clase/para-manana";
import { jsonErrorT } from "@/lib/i18n/servidor";
import type { Clave } from "@/lib/i18n/tipos";

const MAX_NOTES = 6_000;

const patchSchema = z.object({
  id: z.number().int().positive(),
  status: z.enum(PLAN_STATUSES),
  teacherNotes: z.string().trim().max(MAX_NOTES).optional(),
});

/** POST /api/clase/para-manana → { id, proposal }. Saved as a draft: it never applies on its own. */
export async function POST() {
  try {
    return Response.json(await createPlan());
  } catch (e) {
    // With too little data the answer says so instead of inventing an exercise.
    if (e instanceof NotEnoughDataError) return jsonErrorT(e.message as Clave, 422);
    if (e instanceof AiUnavailableError) {
      return jsonErrorT("profesor.api.sinIa", 503);
    }
    console.error("POST /api/clase/para-manana", e);
    const hint = aiErrorHint(e); // what to change in .env.local, if it is a known configuration error
    if (hint) console.warn(`Analista (para mañana): ${hint}`);
    return jsonErrorT("profesor.api.iaCalentamiento", 502);
  }
}

/** PATCH /api/clase/para-manana { id, status, teacherNotes? } → { ok: true }. The teacher's decision. */
export async function PATCH(request: Request) {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return jsonErrorT("profesor.api.jsonMalo", 400);
  }
  const parsed = patchSchema.safeParse(raw);
  if (!parsed.success) return jsonErrorT("profesor.api.decision", 400);
  const { id, status, teacherNotes } = parsed.data;

  if ((await updatePlan(id, status, teacherNotes)) === "not_found") {
    return jsonErrorT("profesor.api.propuestaManana", 404);
  }
  return Response.json({ ok: true });
}
