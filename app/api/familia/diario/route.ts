import { connection } from "next/server";
import { CLEAR_FAMILY_COOKIE } from "@/lib/familia/acceso";
import { familyFromRequest } from "@/lib/familia/servidor";
import { listarEntradas } from "@/lib/diario/servidor";

/**
 * GET /api/familia/diario → { entries: [{ id, text, createdAt, imageUrl }] }: the last 10 entries
 * of the class diary (#216). The same for every family, and nothing about any student.
 */
export async function GET(request: Request) {
  // Outside the try: during the build this promise rejects on purpose so Next
  // marks the route as dynamic. The catch below must not swallow that rejection.
  await connection();
  try {
    if (!(await familyFromRequest(request))) {
      return Response.json(
        { error: "Este código de familia ya no vale. Pide uno nuevo al profe." },
        { status: 401, headers: { "set-cookie": CLEAR_FAMILY_COOKIE } },
      );
    }
    const entries = (await listarEntradas()).map((e) => ({ ...e, imageUrl: `/api/familia/diario/${e.id}/imagen` }));
    return Response.json({ entries }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error("GET /api/familia/diario", e);
    return Response.json({ error: "No se ha podido cargar el diario de clase." }, { status: 500 });
  }
}
