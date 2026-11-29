import "server-only";
import { and, asc, eq, gte, isNull, or } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { HAND_EXPIRY_MS, HAND_PRESENCE_MS, type RaisedHand } from "./manos";

const t = schema.raisedHands;
/** Not lowered, raised less than 30 minutes ago and, if the page sent signs of life, a recent one. */
const up = (now: Date) =>
  and(
    isNull(t.loweredAt),
    gte(t.createdAt, new Date(now.getTime() - HAND_EXPIRY_MS + 1)),
    or(isNull(t.seenAt), gte(t.seenAt, new Date(now.getTime() - HAND_PRESENCE_MS + 1))),
  );

/** This student's raised hand (since when), or null. Only theirs. */
export async function ownHand(studentId: string, now: Date = new Date()): Promise<{ since: Date } | null> {
  const [row] = await db
    .select({ since: t.createdAt })
    .from(t)
    .where(and(eq(t.studentId, studentId), up(now)))
    .orderBy(asc(t.createdAt))
    .limit(1);
  return row ?? null;
}

/**
 * Raises or lowers this student's hand. Raising it when it is already up changes nothing (no
 * duplicates: it keeps its place in the queue); lowering it when it is down changes nothing.
 */
export async function setOwnHand(studentId: string, raised: boolean, now: Date = new Date()): Promise<{ raised: boolean; since: Date | null }> {
  const current = await ownHand(studentId, now);
  if (raised) {
    if (current) return { raised: true, since: current.since };
    await db.insert(t).values({ studentId, createdAt: now });
    return { raised: true, since: now };
  }
  await lowerHand(studentId, now);
  return { raised: false, since: null };
}

/** The raised hands of the class, the oldest first (who raised it first). */
export async function raisedHands(now: Date = new Date()): Promise<RaisedHand[]> {
  return db
    .select({ studentId: t.studentId, name: schema.students.name, since: t.createdAt })
    .from(t)
    .innerJoin(schema.students, eq(schema.students.id, t.studentId))
    .where(up(now))
    .orderBy(asc(t.createdAt), asc(t.id));
}

/** Lowers one student's hand. How many went down (0 or 1). */
export async function lowerHand(studentId: string, now: Date = new Date()): Promise<number> {
  const rows = await db.update(t).set({ loweredAt: now }).where(and(eq(t.studentId, studentId), up(now))).returning({ id: t.id });
  return rows.length;
}

/** Lowers every hand. How many went down. */
export async function lowerAllHands(now: Date = new Date()): Promise<number> {
  const rows = await db.update(t).set({ loweredAt: now }).where(up(now)).returning({ id: t.id });
  return rows.length;
}

/**
 * The student's page is still open with the hand up (every 20 s). Never raises it: if the teacher
 * lowered it, it stays down. Whether it is still up.
 */
export async function touchOwnHand(studentId: string, now: Date = new Date()): Promise<boolean> {
  const rows = await db.update(t).set({ seenAt: now }).where(and(eq(t.studentId, studentId), up(now))).returning({ id: t.id });
  return rows.length > 0;
}
