import "server-only";
import { asc, eq } from "drizzle-orm";
import { connection } from "next/server";
import { db, schema } from "@/lib/db";
import { getExercises, getMisconceptions } from "@/lib/exercises";
import { buildClassGroups, type ClassGroup } from "./grupos";
import { buildClassMap, type ClassMap } from "./mapa";

/**
 * Errors of the class grouped by misconception, from the database.
 * Always read at request time. Callers with a try/catch must await connection() before it.
 */
export async function getClassGroups(): Promise<ClassGroup[]> {
  await connection();
  const { diagnoses, students, attempts } = schema;
  const [misconceptions, rows, passedAttempts] = await Promise.all([
    getMisconceptions(),
    db
      .select({
        id: diagnoses.id,
        studentId: diagnoses.studentId,
        studentName: students.name,
        exerciseId: diagnoses.exerciseId,
        attemptId: diagnoses.attemptId,
        createdAt: diagnoses.createdAt,
        category: diagnoses.category,
        confidence: diagnoses.confidence,
        evidence: diagnoses.evidence,
        answer: attempts.answer,
      })
      .from(diagnoses)
      .innerJoin(students, eq(students.id, diagnoses.studentId))
      .leftJoin(attempts, eq(attempts.id, diagnoses.attemptId)),
    // Passing attempts: a student who solved the exercise after the diagnosis leaves that group.
    db
      .select({
        id: attempts.id,
        studentId: attempts.studentId,
        exerciseId: attempts.exerciseId,
        createdAt: attempts.createdAt,
      })
      .from(attempts)
      .where(eq(attempts.passed, true)),
  ]);
  return buildClassGroups({ diagnoses: rows, misconceptions, passedAttempts });
}

/** Current class map from the database. Always read at request time: it is live data. */
export async function getClassMap(now?: Date): Promise<ClassMap> {
  await connection(); // callers with a try/catch must await connection() before it (see the route)
  const [exercises, students, attempts] = await Promise.all([
    getExercises(),
    db
      .select({ id: schema.students.id, name: schema.students.name })
      .from(schema.students)
      .orderBy(asc(schema.students.name), asc(schema.students.createdAt)),
    db
      .select({
        studentId: schema.attempts.studentId,
        exerciseId: schema.attempts.exerciseId,
        passed: schema.attempts.passed,
        createdAt: schema.attempts.createdAt,
      })
      .from(schema.attempts),
  ]);
  return buildClassMap({
    students,
    exercises: exercises.map(({ id, title }) => ({ id, title })),
    attempts,
    now: now ?? new Date(), // read after connection(): only at request time
  });
}
