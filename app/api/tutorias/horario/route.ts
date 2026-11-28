import { connection } from "next/server";
import { officeHoursStatus } from "@/lib/tutorias/horario";
import { jsonError } from "@/lib/tutorias/peticion";
import { getSlots } from "@/lib/tutorias/servidor";

/**
 * GET /api/tutorias/horario → { slots: [{ weekday, start, end }], openNow, nextOpen, timeZone }.
 * Public. `weekday` 1–7 (Monday = 1), hours "HH:MM" in the server's time zone (`timeZone`);
 * `nextOpen`: when the next slot starts, as ISO, or null with no slots.
 */
export async function GET() {
  // Outside the try: during the build this promise rejects on purpose so Next
  // marks the route as dynamic. The catch below must not swallow that rejection.
  await connection();
  try {
    return Response.json(officeHoursStatus(await getSlots(), new Date()));
  } catch (e) {
    console.error("GET /api/tutorias/horario", e);
    return jsonError("No se ha podido cargar el horario de tutorías.", 500);
  }
}
