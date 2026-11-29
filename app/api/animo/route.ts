import { connection } from "next/server";
import { z } from "zod";
import { MOOD_IDS, MOOD_NOTE_MAX, SOLVE_FIRST } from "@/lib/clase/animo";
import { hasSolved, ownExerciseMood, ownMood, saveMood } from "@/lib/clase/animo-servidor";
import { getExercise } from "@/lib/exercises";
import { getStudentId } from "@/lib/session";
import { jsonError, readBody } from "@/lib/tutorias/peticion";
import { studentExists } from "@/lib/tutorias/servidor";

const CHOOSE = "Elige cómo te ha ido.";
const WHICH = "Falta el ejercicio.";
const UNKNOWN = "Ese ejercicio no existe.";
const exerciseIdSchema = z.string({ error: WHICH }).trim().min(1, WHICH).max(200, UNKNOWN);
const bodySchema = z.object(
  {
    exerciseId: exerciseIdSchema,
    mood: z.enum(MOOD_IDS, { error: CHOOSE }),
    note: z
      .string({ error: "La frase tiene que ser texto." })
      .trim()
      .max(MOOD_NOTE_MAX, `La frase puede tener como mucho ${MOOD_NOTE_MAX} caracteres.`)
      .nullish()
      .transform((note) => note || null),
  },
  { error: CHOOSE },
);

const NO_STUDENT = "Hace falta entrar como alumno.";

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
  try {
    const studentId = await currentStudent();
    if (!studentId) return jsonError(NO_STUDENT, 401);
    const body = await readBody(request, bodySchema, CHOOSE);
    if (!body.ok) return jsonError(body.error, 400);
    const { exerciseId, mood, note } = body.data;
    if (!(await getExercise(exerciseId))) return jsonError(UNKNOWN, 400);
    if (!(await hasSolved(studentId, exerciseId))) return jsonError(SOLVE_FIRST, 409);
    return Response.json(await saveMood({ studentId, exerciseId, mood, note }));
  } catch (e) {
    console.error("POST /api/animo", e);
    return jsonError("No se ha podido guardar cómo te ha ido.", 500);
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
  try {
    const studentId = await currentStudent();
    if (!studentId) return jsonError(NO_STUDENT, 401);
    const raw = new URL(request.url).searchParams.get("exerciseId");
    let mood;
    if (raw === null) mood = await ownMood(studentId);
    else {
      const exerciseId = exerciseIdSchema.safeParse(raw);
      if (!exerciseId.success) return jsonError(exerciseId.error.issues[0]?.message ?? WHICH, 400);
      mood = await ownExerciseMood(studentId, exerciseId.data);
    }
    return Response.json({ mood }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error("GET /api/animo", e);
    return jsonError("No se ha podido cargar cómo te ha ido.", 500);
  }
}
