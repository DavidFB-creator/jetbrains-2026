import "server-only";
import { asc, eq } from "drizzle-orm";
import { connection } from "next/server";
import { db, schema } from "@/lib/db";
import { getExercise, getMisconceptions } from "@/lib/exercises";
import { buildExerciseView, type ExerciseView } from "./ejercicio";
import { idiomaContenido } from "@/lib/i18n/servidor";
import { tDe } from "@/lib/i18n/traducir";

/**
 * One exercise seen across the class (#154), or null if it does not exist.
 * Reads what is saved; it never runs any code.
 * Callers with a try/catch must await connection() before it.
 */
export async function getExerciseView(exerciseId: string): Promise<ExerciseView | null> {
  const idioma = await idiomaContenido();
  await connection();
  const exercise = await getExercise(exerciseId, idioma);
  if (!exercise) return null;
  const { students, attempts, diagnoses } = schema;
  const [misconceptions, studentRows, attemptRows, diagnosisRows] = await Promise.all([
    getMisconceptions(idioma),
    db
      .select({ id: students.id, name: students.name })
      .from(students)
      .orderBy(asc(students.name), asc(students.createdAt)),
    db
      .select({
        id: attempts.id,
        studentId: attempts.studentId,
        answer: attempts.answer,
        output: attempts.output,
        passed: attempts.passed,
        timedOut: attempts.timedOut,
        createdAt: attempts.createdAt,
      })
      .from(attempts)
      .where(eq(attempts.exerciseId, exerciseId)),
    db
      .select({ id: diagnoses.id, studentId: diagnoses.studentId, category: diagnoses.category })
      .from(diagnoses)
      .where(eq(diagnoses.exerciseId, exerciseId)),
  ]);
  return buildExerciseView({
    exercise: { id: exercise.id, title: exercise.title, type: exercise.type, expectedOutput: exercise.expectedOutput },
    students: studentRows,
    attempts: attemptRows,
    diagnoses: diagnosisRows,
    misconceptions,
    now: new Date(), // read after connection(): only at request time
    t: tDe(idioma),
  });
}
