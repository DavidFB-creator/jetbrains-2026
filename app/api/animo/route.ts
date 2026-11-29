import { connection } from "next/server";
import { z } from "zod";
import { MOOD_IDS, MOOD_NOTE_MAX } from "@/lib/clase/animo";
import { hasSolved, ownExerciseMood, ownMood, saveMood } from "@/lib/clase/animo-servidor";
import { getExercise } from "@/lib/exercises";
import { idiomaDeCookies } from "@/lib/i18n/idiomas";
import { tDe } from "@/lib/i18n/traducir";
import type { T } from "@/lib/i18n/tipos";
import { getStudentId } from "@/lib/session";
import { jsonError, readBody } from "@/lib/tutorias/peticion";
import { studentExists } from "@/lib/tutorias/servidor";

const exerciseIdSchema = (t: T) =>
  z.string({ error: t("alumno.api.animo.falta") }).trim().min(1, t("alumno.api.animo.falta")).max(200, t("alumno.api.noExiste"));
const bodySchema = (t: T) =>
  z.object(
    {
      exerciseId: exerciseIdSchema(t),
      mood: z.enum(MOOD_IDS, { error: t("alumno.api.animo.elige") }),
      note: z
        .string({ error: t("alumno.api.animo.fraseTexto") })
        .trim()
        .max(MOOD_NOTE_MAX, t("alumno.api.animo.fraseLarga", { max: MOOD_NOTE_MAX }))
        .nullish()
        .transform((note) => note || null),
    },
    { error: t("alumno.api.animo.elige") },
  );

/** The errors in the language of the request's cookie (#272). */
const tPara = (request?: Request) => tDe(idiomaDeCookies(request?.headers.get("cookie")));

/** The student of the `studentId` cookie, if it exists. Families and the teacher don't answer this. */
async function currentStudent(): Promise<string | null> {
  const studentId = await getStudentId();
  return studentId && (await studentExists(studentId)) ? studentId : null;
}

/**
 * POST /api/animo { exerciseId, mood, note? } → { exerciseId, mood, note, createdAt }:
 * «¿Cómo te ha ido?» after an exercise (#218, #237). With the student's cookie, and only once
 * they have solved that exercise (409 if not). Answering the same exercise again replaces it.
 */
export async function POST(request: Request) {
  const t = tPara(request);
  try {
    const studentId = await currentStudent();
    if (!studentId) return jsonError(t("alumno.api.hayQueEntrar"), 401);
    const body = await readBody(request, bodySchema(t), t("alumno.api.animo.elige"));
    if (!body.ok) return jsonError(body.error, 400);
    const { exerciseId, mood, note } = body.data;
    if (!(await getExercise(exerciseId))) return jsonError(t("alumno.api.noExiste"), 400);
    if (!(await hasSolved(studentId, exerciseId))) return jsonError(t("alumno.api.animo.resuelveAntes"), 409);
    return Response.json(await saveMood({ studentId, exerciseId, mood, note }));
  } catch (e) {
    console.error("POST /api/animo", e);
    return jsonError(t("alumno.api.animo.noGuarda"), 500);
  }
}

/**
 * GET /api/animo?exerciseId=… → { mood: { mood, note, createdAt } | null }: this student's answer
 * to that exercise. Without exerciseId, their latest answer of the last 2 hours. Only their own.
 */
export async function GET(request: Request) {
  // Outside the try: during the build this promise rejects on purpose so Next
  // marks the route as dynamic. The catch below must not swallow that rejection.
  await connection();
  const t = tPara(request);
  try {
    const studentId = await currentStudent();
    if (!studentId) return jsonError(t("alumno.api.hayQueEntrar"), 401);
    const raw = new URL(request.url).searchParams.get("exerciseId");
    let mood;
    if (raw === null) mood = await ownMood(studentId);
    else {
      const exerciseId = exerciseIdSchema(t).safeParse(raw);
      if (!exerciseId.success) return jsonError(exerciseId.error.issues[0]?.message ?? t("alumno.api.animo.falta"), 400);
      mood = await ownExerciseMood(studentId, exerciseId.data);
    }
    return Response.json({ mood }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error("GET /api/animo", e);
    return jsonError(t("alumno.api.animo.noCarga"), 500);
  }
}
