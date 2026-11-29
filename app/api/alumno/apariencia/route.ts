import { connection } from "next/server";
import { z } from "zod";
import { aparienciaSchemaPara } from "@/lib/alumnitos/apariencia";
import { getApariencia, guardarApariencia, veSecretoAlumno } from "@/lib/alumnitos/servidor";
import { idiomaDeCookies } from "@/lib/i18n/idiomas";
import { tDe } from "@/lib/i18n/traducir";
import type { T } from "@/lib/i18n/tipos";
import { getStudentId } from "@/lib/session";

// Only `appearance`: never a student id. Whose it is comes from the cookie. With the secret costume
// (#259) only for a student who may wear it: for anyone else it is a piece that doesn't exist.
const bodySchema = (secreto: boolean, t: T) =>
  z.strictObject(
    { appearance: aparienciaSchemaPara(secreto) },
    { error: (issue) => (issue.code === "unrecognized_keys" ? t("alumno.api.apariencia.solo") : t("alumno.api.apariencia.invalida")) },
  );
const error = (message: string, status: number) => Response.json({ error: message }, { status });
/** The errors in the language of the request's cookie (#272). */
const tPara = (request?: Request) => tDe(idiomaDeCookies(request?.headers.get("cookie")));

/** GET /api/alumno/apariencia → { appearance }: the student's own (or their stable default). */
export async function GET(request?: Request) {
  // Outside the try: during the build this promise rejects on purpose so Next
  // marks the route as dynamic. The catch below must not swallow that rejection.
  await connection();
  const t = tPara(request);
  try {
    const studentId = await getStudentId();
    const appearance = studentId ? await getApariencia(studentId) : null;
    if (!appearance) return error(t("alumno.api.hayQueEntrar"), 401);
    return Response.json({ appearance });
  } catch (e) {
    console.error("GET /api/alumno/apariencia", e);
    return error(t("alumno.api.apariencia.noCarga"), 500);
  }
}

/** PUT /api/alumno/apariencia { appearance } → { appearance }. Only the student's own, catalogue ids only. */
export async function PUT(request: Request) {
  const t = tPara(request);
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return error(t("alumno.api.apariencia.invalida"), 400);
  }
  try {
    const studentId = await getStudentId();
    if (!studentId) return error(t("alumno.api.hayQueEntrar"), 401);
    const secreto = await veSecretoAlumno(studentId);
    if (secreto === null) return error(t("alumno.api.hayQueEntrar"), 401);
    const parsed = bodySchema(secreto, t).safeParse(raw);
    if (!parsed.success) return error(parsed.error.issues[0]?.message ?? t("alumno.api.apariencia.invalida"), 400);
    if (!(await guardarApariencia(studentId, parsed.data.appearance))) return error(t("alumno.api.hayQueEntrar"), 401);
    return Response.json({ appearance: parsed.data.appearance });
  } catch (e) {
    console.error("PUT /api/alumno/apariencia", e);
    return error(t("alumno.api.apariencia.noGuarda"), 500);
  }
}
