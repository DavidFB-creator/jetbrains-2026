import { eq } from "drizzle-orm";
import { z } from "zod";
import { diagnoseStudent } from "@/lib/ai/diagnosticador";
import { openAiTutorModel } from "@/lib/ai/tutor-modelo";
import { answerStudent } from "@/lib/ai/tutor-servicio";
import { db, schema } from "@/lib/db";
import { getExercise } from "@/lib/exercises";
import { getBanco } from "@/lib/exercises/banco";
import { idiomaDeCookies, type Idioma } from "@/lib/i18n/idiomas";
import { tDe } from "@/lib/i18n/traducir";
import { getStudentId } from "@/lib/session";
import { MAX_MESSAGE_LENGTH } from "./limites";

const bodySchema = z.object({
  exerciseId: z.string().min(1).max(200),
  message: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH),
});

const error = (message: string, status: number) => Response.json({ error: message }, { status });

/**
 * The exercise in the student's language (#272): a class exercise or a reto of the bank (#262).
 * The Tutor reads its statement and hints in that language, and its reference hint is in it too.
 */
async function ejercicioEn(id: string, idioma: Idioma) {
  return (await getExercise(id, idioma)) ?? (await getBanco(idioma)).find((reto) => reto.id === id);
}

/** POST /api/tutor → { reply, hintLevel }. The Tutor answers with questions and hints, never the solution. */
export async function POST(request: Request) {
  // The student's language, from the `idioma` cookie (#265, #272): the errors and the Tutor's answer.
  const idioma = idiomaDeCookies(request.headers.get("cookie"));
  const t = tDe(idioma);
  const studentId = await getStudentId();
  if (!studentId) return error(t("alumno.api.sinSesion"), 401);

  const student = await db.query.students.findFirst({ where: eq(schema.students.id, studentId) });
  if (!student) return error(t("alumno.api.sesionInvalida"), 401);

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return error(t("alumno.api.jsonInvalido"), 400);
  }
  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) {
    const tooLong = parsed.error.issues.some((issue) => issue.path[0] === "message" && issue.code === "too_big");
    return error(tooLong ? t("alumno.api.mensajeLargo", { max: MAX_MESSAGE_LENGTH }) : t("alumno.api.mensajeVacio"), 400);
  }

  const exercise = await ejercicioEn(parsed.data.exerciseId, idioma);
  if (!exercise) return error(t("alumno.api.noExiste"), 400);

  const { reply, hintLevel } = await answerStudent(
    { studentId, exercise, message: parsed.data.message, idioma },
    // The new diagnosis writes its sentence in the same language (#277): the cookie of this request.
    { model: openAiTutorModel, diagnose: (student, exerciseId) => diagnoseStudent(student, exerciseId, undefined, idioma) },
  );
  return Response.json({ reply, hintLevel });
}
