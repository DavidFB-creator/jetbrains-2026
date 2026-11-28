import "server-only";
import { asc } from "drizzle-orm";
import { connection } from "next/server";
import { db, schema } from "@/lib/db";
import { getExercises, getMisconceptions } from "@/lib/exercises";
import { buildStuckWithoutHelp, type StuckWithoutHelp } from "./atascados";

/**
 * «Atascados sin pedir ayuda», read now from the database.
 * Callers with a try/catch must await connection() before it.
 */
export async function getStuckWithoutHelp(): Promise<StuckWithoutHelp[]> {
  await connection();
  const { students, attempts, tutorMessages, diagnoses } = schema;
  const [exercises, misconceptions, studentRows, attemptRows, messageRows, diagnosisRows] = await Promise.all([
    getExercises(),
    getMisconceptions(),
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
  return buildStuckWithoutHelp({
    students: studentRows,
    exercises: exercises.map(({ id, title }) => ({ id, title })),
    attempts: attemptRows,
    messages: messageRows,
    diagnoses: diagnosisRows,
    misconceptions,
    now: new Date(), // read after connection(): only at request time
  });
}
