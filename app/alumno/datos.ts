import "server-only";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";

/** The student behind the cookie, or `null` if they no longer exist (e.g. the database was reset). */
export async function findStudent(id: string): Promise<{ id: string; name: string } | null> {
  const [student] = await db
    .select({ id: schema.students.id, name: schema.students.name })
    .from(schema.students)
    .where(eq(schema.students.id, id))
    .limit(1);
  return student ?? null;
}

/** The student has failed this exercise at least once (the Tutor then opens with a question). */
export async function hasFailedAttempt(studentId: string, exerciseId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: schema.attempts.id })
    .from(schema.attempts)
    .where(
      and(
        eq(schema.attempts.studentId, studentId),
        eq(schema.attempts.exerciseId, exerciseId),
        eq(schema.attempts.passed, false),
      ),
    )
    .limit(1);
  return row !== undefined;
}

/** Ids of the exercises the student has passed at least once. */
export async function getSolvedExerciseIds(studentId: string): Promise<Set<string>> {
  const rows = await db
    .selectDistinct({ exerciseId: schema.attempts.exerciseId })
    .from(schema.attempts)
    .where(and(eq(schema.attempts.studentId, studentId), eq(schema.attempts.passed, true)));
  return new Set(rows.map((row) => row.exerciseId));
}
