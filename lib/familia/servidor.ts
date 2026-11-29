// Families (#198): codes, the family behind a cookie and its summary. Server only.
import "server-only";
import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { cookies } from "next/headers";
import { db, schema } from "@/lib/db";
import { getExercises, getMisconceptions, IDIOMA_POR_DEFECTO, type Idioma } from "@/lib/exercises";
import { getSlots, studentExists } from "@/lib/tutorias/servidor";
import { officeHoursStatus } from "@/lib/tutorias/horario";
import {
  cookieFrom,
  FAMILIA_COOKIE,
  familyTokenMatches,
  generateFamilyCode,
  hashFamilyCode,
  parseFamilyToken,
  type FamilyAccessRow,
} from "./acceso";
import { buildFamilySummary, type FamilySummary } from "./resumen";

export type Family = { accessId: number; studentId: string };

/**
 * A new code for this student's family, revoking the one they had (only one active). Returns
 * the code: the only time anyone sees it, since only its hash is kept. Null if the student
 * doesn't exist.
 */
export async function createFamilyCode(studentId: string, now = new Date()): Promise<string | null> {
  if (!(await studentExists(studentId))) return null;
  const code = generateFamilyCode();
  await db.transaction(async (tx) => {
    await tx
      .update(schema.familyAccess)
      .set({ revokedAt: now })
      .where(and(eq(schema.familyAccess.studentId, studentId), isNull(schema.familyAccess.revokedAt)));
    await tx.insert(schema.familyAccess).values({ studentId, codeHash: hashFamilyCode(code), createdAt: now });
  });
  return code;
}

/** Revokes this student's active code, if any (and with it the family's cookie). False if the student doesn't exist. */
export async function revokeFamilyCode(studentId: string, now = new Date()): Promise<boolean> {
  if (!(await studentExists(studentId))) return false;
  await db
    .update(schema.familyAccess)
    .set({ revokedAt: now })
    .where(and(eq(schema.familyAccess.studentId, studentId), isNull(schema.familyAccess.revokedAt)));
  return true;
}

/** Every student, whether their family has an active code and since when (null without one). */
export async function listFamilyAccess(): Promise<{ id: string; name: string; hasActiveCode: boolean; createdAt: string | null }[]> {
  const rows = await db
    .select({ id: schema.students.id, name: schema.students.name, codeCreatedAt: schema.familyAccess.createdAt })
    .from(schema.students)
    .leftJoin(
      schema.familyAccess,
      and(eq(schema.familyAccess.studentId, schema.students.id), isNull(schema.familyAccess.revokedAt)),
    )
    .orderBy(asc(schema.students.name), asc(schema.students.createdAt));
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    hasActiveCode: r.codeCreatedAt !== null,
    createdAt: r.codeCreatedAt?.toISOString() ?? null,
  }));
}

/** The students' names and ids, for the family's door in MODO_DEMO (#285). */
export async function classStudents(): Promise<{ id: string; name: string }[]> {
  return db.select({ id: schema.students.id, name: schema.students.name }).from(schema.students).orderBy(asc(schema.students.name));
}

/**
 * The family's access in MODO_DEMO (#285): the student's active one, so a family entering by name
 * doesn't revoke the link the teacher printed, or a new one if there is none. Null if the
 * student doesn't exist.
 */
export async function demoFamilyAccess(studentId: string, now = new Date()): Promise<FamilyAccessRow | null> {
  const active = async () => {
    const [row] = await db
      .select()
      .from(schema.familyAccess)
      .where(and(eq(schema.familyAccess.studentId, studentId), isNull(schema.familyAccess.revokedAt)));
    return row ?? null;
  };
  const found = await active();
  if (found) return found;
  if ((await createFamilyCode(studentId, now)) === null) return null;
  return active();
}

/** The active access for a code the family typed (already normalized), or null. */
export async function findActiveAccess(code: string): Promise<FamilyAccessRow | null> {
  const [row] = await db
    .select()
    .from(schema.familyAccess)
    .where(and(eq(schema.familyAccess.codeHash, hashFamilyCode(code)), isNull(schema.familyAccess.revokedAt)));
  return row ?? null;
}

/**
 * The family behind a `familia` cookie: well formed, not expired, signed for an access row that
 * is still active and for the same student. Anything else, null. This is where revoking a code
 * ends its cookies: proxy.ts only checks that there is a well-formed cookie.
 */
export async function familyFromToken(token: string | undefined, now: number): Promise<Family | null> {
  const parsed = parseFamilyToken(token, now);
  if (!parsed) return null;
  const [access] = await db.select().from(schema.familyAccess).where(eq(schema.familyAccess.id, parsed.accessId));
  if (!access || !familyTokenMatches(parsed, access)) return null;
  return { accessId: access.id, studentId: access.studentId };
}

/** For route handlers. The student always comes from the signed cookie, never from the request's ids. */
export function familyFromRequest(request: Request, now = Date.now()): Promise<Family | null> {
  return familyFromToken(cookieFrom(request, FAMILIA_COOKIE), now);
}

/** For the family's pages (server components). */
export async function getFamily(now = Date.now()): Promise<Family | null> {
  return familyFromToken((await cookies()).get(FAMILIA_COOKIE)?.value, now);
}

/** What the family sees (see ./resumen.ts for what never goes in). Null if the student no longer exists. */
export async function getFamilySummary(studentId: string, now = new Date(), idioma: Idioma = IDIOMA_POR_DEFECTO): Promise<FamilySummary | null> {
  const [student] = await db.select({ name: schema.students.name }).from(schema.students).where(eq(schema.students.id, studentId));
  if (!student) return null;

  const [exercises, misconceptions, attempts, slots, [lastAttempt], [lastMessage]] = await Promise.all([
    // The exercises' and the topics' texts in the family's language (#272).
    getExercises(idioma),
    getMisconceptions(idioma),
    db
      .select({ exerciseId: schema.attempts.exerciseId, passed: schema.attempts.passed })
      .from(schema.attempts)
      .where(eq(schema.attempts.studentId, studentId)),
    getSlots(),
    db
      .select({ at: schema.attempts.createdAt })
      .from(schema.attempts)
      .where(eq(schema.attempts.studentId, studentId))
      .orderBy(desc(schema.attempts.createdAt))
      .limit(1),
    db
      .select({ at: schema.tutorMessages.createdAt })
      .from(schema.tutorMessages)
      .where(and(eq(schema.tutorMessages.studentId, studentId), eq(schema.tutorMessages.role, "student")))
      .orderBy(desc(schema.tutorMessages.createdAt))
      .limit(1),
  ]);

  const times = [lastAttempt?.at, lastMessage?.at].filter((d): d is Date => d instanceof Date);
  const lastActivity = times.length > 0 ? new Date(Math.max(...times.map((d) => d.getTime()))) : null;

  return buildFamilySummary({
    studentName: student.name,
    exercises,
    misconceptions,
    attempts,
    lastActivity,
    officeHours: officeHoursStatus(slots, now),
  });
}
