import { connection } from "next/server";
import { z } from "zod";
import { aparienciaSchema } from "@/lib/alumnitos/apariencia";
import { getApariencia, guardarApariencia } from "@/lib/alumnitos/servidor";
import { getStudentId } from "@/lib/session";

const SIN_ALUMNO = "Hace falta entrar como alumno.";
const INVALIDA = "Manda la apariencia como { appearance: { color, ojos, antena, sombrero, traje, zapatos } }.";
// Only `appearance`: never a student id. Whose it is comes from the cookie.
const bodySchema = z.strictObject(
  { appearance: aparienciaSchema },
  { error: (issue) => (issue.code === "unrecognized_keys" ? "Solo se puede mandar la apariencia." : INVALIDA) },
);
const error = (message: string, status: number) => Response.json({ error: message }, { status });

/** GET /api/alumno/apariencia → { appearance }: the student's own (or their stable default). */
export async function GET() {
  // Outside the try: during the build this promise rejects on purpose so Next
  // marks the route as dynamic. The catch below must not swallow that rejection.
  await connection();
  try {
    const studentId = await getStudentId();
    const appearance = studentId ? await getApariencia(studentId) : null;
    if (!appearance) return error(SIN_ALUMNO, 401);
    return Response.json({ appearance });
  } catch (e) {
    console.error("GET /api/alumno/apariencia", e);
    return error("No se ha podido cargar tu alumnito.", 500);
  }
}

/** PUT /api/alumno/apariencia { appearance } → { appearance }. Only the student's own, catalogue ids only. */
export async function PUT(request: Request) {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return error(INVALIDA, 400);
  }
  try {
    const studentId = await getStudentId();
    if (!studentId) return error(SIN_ALUMNO, 401);
    const parsed = bodySchema.safeParse(raw);
    if (!parsed.success) return error(parsed.error.issues[0]?.message ?? INVALIDA, 400);
    if (!(await guardarApariencia(studentId, parsed.data.appearance))) return error(SIN_ALUMNO, 401);
    return Response.json({ appearance: parsed.data.appearance });
  } catch (e) {
    console.error("PUT /api/alumno/apariencia", e);
    return error("No se ha podido guardar tu alumnito.", 500);
  }
}
