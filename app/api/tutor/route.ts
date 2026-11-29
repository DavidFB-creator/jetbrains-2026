import { eq } from "drizzle-orm";
import { z } from "zod";
import { diagnoseStudent } from "@/lib/ai/diagnosticador";
import { openAiTutorModel } from "@/lib/ai/tutor-modelo";
import { answerStudent } from "@/lib/ai/tutor-servicio";
import { buscarEjercicio } from "@/lib/clase/retos-servidor";
import { db, schema } from "@/lib/db";
import { getStudentId } from "@/lib/session";
import { MAX_MESSAGE_LENGTH } from "./limites";

const bodySchema = z.object({
  exerciseId: z.string().min(1).max(200),
  message: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH),
});

const error = (message: string, status: number) => Response.json({ error: message }, { status });

/** POST /api/tutor → { reply, hintLevel }. The Tutor answers with questions and hints, never the solution. */
export async function POST(request: Request) {
  const studentId = await getStudentId();
  if (!studentId) return error("Falta la sesión del alumno. Vuelve a entrar con tu nombre.", 401);

  const student = await db.query.students.findFirst({ where: eq(schema.students.id, studentId) });
  if (!student) return error("La sesión del alumno no es válida. Vuelve a entrar con tu nombre.", 401);

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return error("El cuerpo de la petición no es JSON válido.", 400);
  }
  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) {
    const tooLong = parsed.error.issues.some((issue) => issue.path[0] === "message" && issue.code === "too_big");
    return error(
      tooLong ? `El mensaje puede tener como mucho ${MAX_MESSAGE_LENGTH} caracteres.` : "Escribe un mensaje para el tutor.",
      400,
    );
  }

  // Also a reto of the bank (#262): the Tutor helps with it like with any exercise.
  const exercise = await buscarEjercicio(parsed.data.exerciseId);
  if (!exercise) return error("Ese ejercicio no existe.", 400);

  const { reply, hintLevel } = await answerStudent(
    { studentId, exercise, message: parsed.data.message },
    { model: openAiTutorModel, diagnose: diagnoseStudent },
  );
  return Response.json({ reply, hintLevel });
}
