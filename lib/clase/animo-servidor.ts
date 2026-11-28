import "server-only";
import { and, desc, eq, gte } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { buildClassMood, MOOD_REPLACE_MS, MOOD_WINDOW_MS, type ClassMood, type MoodId } from "./animo";

export type OwnMood = { mood: MoodId; note: string | null; createdAt: Date };

/**
 * Saves how a student felt. If they already answered in the last 30 minutes, that answer is
 * replaced (mood, sentence and time): at most 1 per student every 30 minutes.
 */
export async function saveMood(input: { studentId: string; mood: MoodId; note: string | null; now?: Date }): Promise<OwnMood> {
  const now = input.now ?? new Date();
  const t = schema.moodCheckins;
  const [recent] = await db
    .select({ id: t.id })
    .from(t)
    .where(and(eq(t.studentId, input.studentId), gte(t.createdAt, new Date(now.getTime() - MOOD_REPLACE_MS))))
    .orderBy(desc(t.createdAt), desc(t.id))
    .limit(1);
  const values = { mood: input.mood, note: input.note, createdAt: now };
  if (recent) await db.update(t).set(values).where(eq(t.id, recent.id));
  else await db.insert(t).values({ studentId: input.studentId, ...values });
  return values;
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

/** A student's latest answers (for their file), the newest first, whenever they were. */
export async function studentMoods(studentId: string, limit = 5): Promise<OwnMood[]> {
  const t = schema.moodCheckins;
  return db
    .select({ mood: t.mood, note: t.note, createdAt: t.createdAt })
    .from(t)
    .where(eq(t.studentId, studentId))
    .orderBy(desc(t.createdAt), desc(t.id))
    .limit(limit);
}
