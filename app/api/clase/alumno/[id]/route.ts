import { connection } from "next/server";
import { getStudentFile } from "@/lib/clase/datos";
import { jsonErrorT } from "@/lib/i18n/servidor";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** GET /api/clase/alumno/[id] → { student, exercises: [{ id, title, state, attempts, lastAnswer, diagnoses, messages }] } */
export async function GET(_request: Request, ctx: RouteContext<"/api/clase/alumno/[id]">) {
  // Outside the try: during the build this promise rejects on purpose so Next
  // marks the route as dynamic. The catch below must not swallow that rejection.
  await connection();
  const { id } = await ctx.params;
  if (!UUID.test(id)) return jsonErrorT("profesor.api.idAlumno", 400);

  try {
    const file = await getStudentFile(id);
    if (!file) return jsonErrorT("profesor.api.alumnoNoExiste", 404);
    return Response.json(file);
  } catch (error) {
    console.error("GET /api/clase/alumno/[id]", error);
    return jsonErrorT("profesor.api.ficha", 500);
  }
}
