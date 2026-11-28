import { z } from "zod";
import { officeHoursStatus, slotsSchema } from "@/lib/tutorias/horario";
import { jsonError, readBody } from "@/lib/tutorias/peticion";
import { replaceSlots } from "@/lib/tutorias/servidor";

const INVALID = "Manda el horario como { slots: [{ weekday, start, end }] }.";
const bodySchema = z.object({ slots: z.array(z.unknown(), { error: INVALID }).pipe(slotsSchema) }, { error: INVALID });

/**
 * PUT /api/clase/tutorias/horario { slots } → the new timetable, as GET /api/tutorias/horario.
 * Replaces the whole timetable; 400 if a slot is not valid or two of them overlap.
 */
export async function PUT(request: Request) {
  const body = await readBody(request, bodySchema, INVALID);
  if (!body.ok) return jsonError(body.error, 400);
  try {
    await replaceSlots(body.data.slots);
    return Response.json(officeHoursStatus(body.data.slots, new Date()));
  } catch (e) {
    console.error("PUT /api/clase/tutorias/horario", e);
    return jsonError("No se ha podido guardar el horario.", 500);
  }
}
