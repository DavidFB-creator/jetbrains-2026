import "server-only";
import { asc } from "drizzle-orm";
import { connection } from "next/server";
import { db, schema } from "@/lib/db";
import { getExercises, getMisconceptions } from "@/lib/exercises";
import { buildStuckWithoutHelp, type StuckWithoutHelp } from "./atascados";
import { soloDeClase } from "./parecido";
import { idiomaContenido } from "@/lib/i18n/servidor";
import { tDe } from "@/lib/i18n/traducir";

/**
 * «Atascados sin pedir ayuda», read now from the database.
 * Callers with a try/catch must await connection() before it.
 */
export async function getStuckWithoutHelp(): Promise<StuckWithoutHelp[]> {
  const idioma = await idiomaContenido();
  await connection();
  const { students, attempts, tutorMessages, diagnoses } = schema;
  const [exercises, misconceptions, studentRows, attemptRows, messageRows, diagnosisRows] = await Promise.all([
    getExercises(idioma),
    getMisconceptions(idioma),
    db
      .select({ id: students.id, name: students.name })
      .from(students)
      .orderBy(asc(students.name), asc(students.createdAt)),
    db
      .select({
        studentId: attempts.studentId,
        exerciseId: attempts.exerciseId,
        passed: attempts.passed,
        createdAt: attempts.createdAt,
      })
      .from(attempts),
    db
      .selectDistinct({
        studentId: tutorMessages.studentId,
        exerciseId: tutorMessages.exerciseId,
        role: tutorMessages.role,
      })
      .from(tutorMessages),
    db
      .select({
        id: diagnoses.id,
        studentId: diagnoses.studentId,
        exerciseId: diagnoses.exerciseId,
        category: diagnoses.category,
      })
      .from(diagnoses),
  ]);
  // Only the class's exercises: the bank's retos (#262) are extra practice, not class work.
  const ids = new Set(exercises.map((exercise) => exercise.id));
  return buildStuckWithoutHelp({
    students: studentRows,
    exercises: exercises.map(({ id, title }) => ({ id, title })),
    attempts: soloDeClase(attemptRows, ids),
    messages: soloDeClase(messageRows, ids),
    diagnoses: soloDeClase(diagnosisRows, ids),
    misconceptions,
    t: tDe(idioma),
  });
}
