import { z } from "zod";
import { officeHoursStatus, slotsSchema } from "@/lib/tutorias/horario";
import { jsonErrorT, readBody } from "@/lib/tutorias/peticion";
import { replaceSlots } from "@/lib/tutorias/servidor";
import type { Clave } from "@/lib/i18n/tipos";

const INVALID = "profesor.api.horarioFormato";
const bodySchema = z.object({ slots: z.array(z.unknown(), { error: INVALID }).pipe(slotsSchema) }, { error: INVALID });

/**
 * PUT /api/clase/tutorias/horario { slots } → the new timetable, as GET /api/tutorias/horario.
 * Replaces the whole timetable; 400 if a slot is not valid or two of them overlap.
 */
export async function PUT(request: Request) {
  const body = await readBody(request, bodySchema, INVALID);
  if (!body.ok) return jsonErrorT(body.error as Clave, 400);
  try {
    await replaceSlots(body.data.slots);
    return Response.json(officeHoursStatus(body.data.slots, new Date()));
  } catch (e) {
    console.error("PUT /api/clase/tutorias/horario", e);
    return jsonErrorT("profesor.api.guardarHorario", 500);
  }
}
