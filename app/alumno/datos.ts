import "server-only";
import { and, desc, eq, gt } from "drizzle-orm";
import { aparienciaSchemaPara, resolverApariencia, type Apariencia } from "@/lib/alumnitos/apariencia";
import { veSecreto } from "@/lib/alumnitos/secreto";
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

/**
 * Predict: the student's last prediction failed and they have not written to the
 * Tutor since. Until they do, «Comprobar» stays locked, also after a reload (#77).
 * Returns that prediction (the student's own text), or `null`.
 */
export async function pendingExplanation(studentId: string, exerciseId: string): Promise<string | null> {
  const [last] = await db
    .select({ answer: schema.attempts.answer, passed: schema.attempts.passed, createdAt: schema.attempts.createdAt })
    .from(schema.attempts)
    .where(and(eq(schema.attempts.studentId, studentId), eq(schema.attempts.exerciseId, exerciseId)))
    .orderBy(desc(schema.attempts.id))
    .limit(1);
  if (!last || last.passed) return null;
  const [message] = await db
    .select({ id: schema.tutorMessages.id })
    .from(schema.tutorMessages)
    .where(
      and(
        eq(schema.tutorMessages.studentId, studentId),
        eq(schema.tutorMessages.exerciseId, exerciseId),
        eq(schema.tutorMessages.role, "student"),
        gt(schema.tutorMessages.createdAt, last.createdAt),
      ),
    )
    .limit(1);
  return message ? null : last.answer;
}

/**
 * The student's alumnito (#214, #221): the saved one or their stable default, and whether they
 * ever chose one (if not, /alumno invites them to, once).
 */
export async function miAlumnito(studentId: string): Promise<{ apariencia: Apariencia; elegido: boolean; secreto: boolean }> {
  const [row] = await db
    .select({ appearance: schema.students.appearance, name: schema.students.name })
    .from(schema.students)
    .where(eq(schema.students.id, studentId));
  // The secret capybara costume (#259) only for students called María.
  const secreto = veSecreto(row?.name);
  return {
    apariencia: resolverApariencia(row?.appearance, studentId, secreto),
    elegido: aparienciaSchemaPara(secreto).safeParse(row?.appearance).success,
    secreto,
  };
}
