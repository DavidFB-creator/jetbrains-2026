import { connection } from "next/server";
import { z } from "zod";
import { MOOD_IDS, MOOD_NOTE_MAX } from "@/lib/clase/animo";
import { ownMood, saveMood } from "@/lib/clase/animo-servidor";
import { getStudentId } from "@/lib/session";
import { jsonError, readBody } from "@/lib/tutorias/peticion";
import { studentExists } from "@/lib/tutorias/servidor";

const CHOOSE = "Elige cómo te ha ido.";
const bodySchema = z.object(
  {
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
 * POST /api/animo { mood, note? } → { mood, note, createdAt }: «¿Cómo os ha ido?» (#218).
 * With the student's cookie. A second answer within 30 minutes replaces the first one.
 */
export async function POST(request: Request) {
  try {
    const studentId = await currentStudent();
    if (!studentId) return jsonError(NO_STUDENT, 401);
    const body = await readBody(request, bodySchema, CHOOSE);
    if (!body.ok) return jsonError(body.error, 400);
    return Response.json(await saveMood({ studentId, ...body.data }));
  } catch (e) {
    console.error("POST /api/animo", e);
    return jsonError("No se ha podido guardar cómo te ha ido.", 500);
  }
}

/** GET /api/animo → { mood: { mood, note, createdAt } | null }: only this student's own latest answer. */
export async function GET() {
  // Outside the try: during the build this promise rejects on purpose so Next
  // marks the route as dynamic. The catch below must not swallow that rejection.
  await connection();
  try {
    const studentId = await currentStudent();
    if (!studentId) return jsonError(NO_STUDENT, 401);
    return Response.json({ mood: await ownMood(studentId) }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error("GET /api/animo", e);
    return jsonError("No se ha podido cargar cómo te ha ido.", 500);
  }
}
