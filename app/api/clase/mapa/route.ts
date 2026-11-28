import { connection } from "next/server";
import { aparienciaDesde } from "@/lib/alumnitos/apariencia";
import { aparienciasDeLaClase } from "@/lib/alumnitos/servidor";
import { getClassMap } from "@/lib/clase/datos";

/**
 * GET /api/clase/mapa → { students, exercises, cells, needsSupport, ahead }.
 * Each of `students` also carries its `appearance` (#214): the alumnito, saved or the stable default.
 */
export async function GET() {
  // Outside the try: during the build this promise rejects on purpose so Next
  // marks the route as dynamic. The catch below must not swallow that rejection.
  await connection();
  try {
    const [map, apariencias] = await Promise.all([getClassMap(), aparienciasDeLaClase()]);
    // A student who came in between the two queries gets their default.
    const students = map.students.map((s) => ({ ...s, appearance: apariencias.get(s.id) ?? aparienciaDesde(s.id) }));
    return Response.json({ ...map, students });
  } catch (error) {
    console.error("GET /api/clase/mapa", error);
    return Response.json({ error: "No se ha podido cargar el mapa de la clase." }, { status: 500 });
  }
}
