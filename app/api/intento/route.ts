import { eq } from "drizzle-orm";
import { z } from "zod";
import { diagnoseStudent } from "@/lib/ai/diagnosticador";
import { db, schema } from "@/lib/db";
import { buscarEjercicio } from "@/lib/clase/retos-servidor";
import { outputsMatch } from "@/lib/exercises/compare";
import { idiomaDeCookies } from "@/lib/i18n/idiomas";
import { tDe } from "@/lib/i18n/traducir";
import { getStudentId } from "@/lib/session";

const MAX_TEXT = 20_000;

const bodySchema = z.object({
  exerciseId: z.string().min(1).max(200),
  answer: z.string().max(MAX_TEXT), // code (fix, parsons) or prediction (predict)
  output: z.string().max(MAX_TEXT),
  passed: z.boolean(),
  timedOut: z.boolean(),
});

const error = (message: string, status: number) => Response.json({ error: message }, { status });

/** POST /api/intento → { attemptId, passed }. Saves the attempt of the current student (and diagnoses it if it failed). */
export async function POST(request: Request) {
  // The student's language, from the `idioma` cookie (#265, #272): the errors and the diagnosis sentence.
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
  if (!parsed.success) return error(t("alumno.api.intentoInvalido"), 400);
  const body = parsed.data;

  // A class exercise or a reto of the bank (#262): saved the same way, by its id.
  // In the student's language (#357): «Prediu» is checked against the output of the code they saw.
  const exercise = await buscarEjercicio(body.exerciseId, idioma);
  if (!exercise) return error(t("alumno.api.noExiste"), 400);

  // fix and parsons: the client runs the code with Pyodide and sends `passed`.
  // predict: the server compares the prediction with the expected output.
  const passed = exercise.type === "predict" ? outputsMatch(body.answer, exercise.expectedOutput) : body.passed;

  const [attempt] = await db
    .insert(schema.attempts)
    .values({
      studentId,
      exerciseId: exercise.id,
      answer: body.answer,
      output: body.output,
      passed,
      timedOut: body.timedOut,
    })
    .returning({ id: schema.attempts.id });

  // Failed attempt: the Diagnosticador labels the underlying error and saves it as
  // the student's memory, which the teacher and the Tutor read from the database.
  // It never goes back to the browser: naming the error is half the solution.
  // Awaited so the Tutor, which opens right after a failed «Comprobar», already has it.
  // Without AI (no key, or OpenAI fails) nothing is saved and the attempt still is.
  // Its sentence for the teacher, in the language of this request (#277).
  if (!passed) await diagnoseStudent(studentId, exercise.id, attempt.id, idioma);

  return Response.json({ attemptId: attempt.id, passed });
}
