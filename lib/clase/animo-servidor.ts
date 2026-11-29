import "server-only";
import { and, desc, eq, gte } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { buildClassMood, MOOD_WINDOW_MS, type ClassMood, type MoodId } from "./animo";

export type OwnMood = { mood: MoodId; note: string | null; createdAt: Date };
export type ExerciseMood = OwnMood & { exerciseId: string | null };

/** Whether this student has a correct attempt in this exercise (#237: only then may they answer). */
export async function hasSolved(studentId: string, exerciseId: string): Promise<boolean> {
  const a = schema.attempts;
  const [row] = await db
    .select({ id: a.id })
    .from(a)
    .where(and(eq(a.studentId, studentId), eq(a.exerciseId, exerciseId), eq(a.passed, true)))
    .limit(1);
  return row !== undefined;
}

/**
 * Saves how a student felt after an exercise (#237). One answer per student and exercise:
 * answering the same exercise again replaces it (mood, sentence and time).
 */
export async function saveMood(input: { studentId: string; exerciseId: string; mood: MoodId; note: string | null; now?: Date }): Promise<ExerciseMood> {
  const now = input.now ?? new Date();
  const t = schema.moodCheckins;
  const [previous] = await db
    .select({ id: t.id })
    .from(t)
    .where(and(eq(t.studentId, input.studentId), eq(t.exerciseId, input.exerciseId)))
    .orderBy(desc(t.id))
    .limit(1);
  const values = { mood: input.mood, note: input.note, createdAt: now };
  if (previous) await db.update(t).set(values).where(eq(t.id, previous.id));
  else await db.insert(t).values({ studentId: input.studentId, exerciseId: input.exerciseId, ...values });
  return { ...values, exerciseId: input.exerciseId };
}

/** This student's answer to one exercise, or null. Only theirs. */
export async function ownExerciseMood(studentId: string, exerciseId: string): Promise<OwnMood | null> {
  const t = schema.moodCheckins;
  const [row] = await db
    .select({ mood: t.mood, note: t.note, createdAt: t.createdAt })
    .from(t)
    .where(and(eq(t.studentId, studentId), eq(t.exerciseId, exerciseId)))
    .orderBy(desc(t.id))
    .limit(1);
  return row ?? null;
}

/** This student's latest answer in the last 2 hours, or null. Only theirs: never anyone else's. */
export async function ownMood(studentId: string, now: Date = new Date()): Promise<OwnMood | null> {
  const t = schema.moodCheckins;
  const [row] = await db
    .select({ mood: t.mood, note: t.note, createdAt: t.createdAt })
    .from(t)
    .where(and(eq(t.studentId, studentId), gte(t.createdAt, new Date(now.getTime() - MOOD_WINDOW_MS))))
    .orderBy(desc(t.createdAt), desc(t.id))
    .limit(1);
  return row ?? null;
}

/** The class mood of the last 2 hours, for the teacher (GET /api/clase/animo). */
export async function getClassMood(now: Date = new Date()): Promise<ClassMood> {
  const t = schema.moodCheckins;
  const [checkins, students] = await Promise.all([
    db
      .select({ id: t.id, studentId: t.studentId, mood: t.mood, note: t.note, createdAt: t.createdAt })
      .from(t)
      .where(gte(t.createdAt, new Date(now.getTime() - MOOD_WINDOW_MS))),
    db.select({ id: schema.students.id, name: schema.students.name }).from(schema.students),
  ]);
  return buildClassMood({ checkins, students, now });
}

/** A student's latest answers (for their file), the newest first, whenever they were, with their exercise. */
export async function studentMoods(studentId: string, limit = 5): Promise<ExerciseMood[]> {
  const t = schema.moodCheckins;
  return db
    .select({ mood: t.mood, note: t.note, createdAt: t.createdAt, exerciseId: t.exerciseId })
    .from(t)
    .where(eq(t.studentId, studentId))
    .orderBy(desc(t.createdAt), desc(t.id))
    .limit(limit);
}
