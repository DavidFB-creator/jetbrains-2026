// Office hours and messages to the teacher (#198): the database part. Server only.
import "server-only";
import { and, asc, desc, eq, gt, inArray, isNotNull, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { Idioma } from "@/lib/i18n/idiomas";
import { tDe } from "@/lib/i18n/traducir";
import { closedMessage, isOpen, sortSlots, type Slot } from "./horario";

export type Sender = "alumno" | "familia";
export const MESSAGES_PER_HOUR = 5;
const HOUR_MS = 60 * 60 * 1000;

export async function studentExists(studentId: string): Promise<boolean> {
  const [row] = await db.select({ id: schema.students.id }).from(schema.students).where(eq(schema.students.id, studentId));
  return row !== undefined;
}

// ── Office hours ──────────────────────────────────────────────────────────────────────

export async function getSlots(): Promise<Slot[]> {
  const rows = await db
    .select({ weekday: schema.officeHours.weekday, start: schema.officeHours.start, end: schema.officeHours.end })
    .from(schema.officeHours);
  return sortSlots(rows);
}

/** Replaces the whole timetable. The slots must already be valid (slotsSchema). */
export async function replaceSlots(slots: readonly Slot[], now = new Date()): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.delete(schema.officeHours);
    if (slots.length > 0) {
      await tx.insert(schema.officeHours).values(slots.map((s) => ({ weekday: s.weekday, start: s.start, end: s.end, createdAt: now })));
    }
  });
}

// ── Messages ──────────────────────────────────────────────────────────────────────────

/** What a student or a family sees of their own messages. */
export type OwnMessage = {
  id: number;
  body: string;
  createdAt: string;
  readAt: string | null;
  reply: string | null;
  repliedAt: string | null;
  /** When the student or the family saw the reply (#346); null if not yet, or if there is none. */
  replyReadAt: string | null;
};
/** What the teacher sees in the inbox. */
export type InboxMessage = OwnMessage & { studentId: string; studentName: string; from: Sender };

const iso = (date: Date | null) => date?.toISOString() ?? null;

export type SendResult = { ok: true; id: number } | { ok: false; status: 409 | 429; error: string };

/** Only within office hours, and at most 5 an hour for each student and sender (alumno or familia). */
export async function sendMessage(
  input: { studentId: string; from: Sender; body: string; /** For the errors (#273); Spanish by default. */ idioma?: Idioma },
  now = new Date(),
): Promise<SendResult> {
  const idioma = input.idioma ?? "es";
  const slots = await getSlots();
  if (!isOpen(slots, now)) return { ok: false, status: 409, error: closedMessage(slots, idioma) };

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)` })
    .from(schema.messages)
    .where(
      and(
        eq(schema.messages.studentId, input.studentId),
        eq(schema.messages.from, input.from),
        gt(schema.messages.createdAt, new Date(now.getTime() - HOUR_MS)),
      ),
    );
  if (count >= MESSAGES_PER_HOUR) {
    return {
      ok: false,
      status: 429,
      error: tDe(idioma)("profesor.tutorias.limite", { n: MESSAGES_PER_HOUR }),
    };
  }

  const [row] = await db
    .insert(schema.messages)
    .values({ studentId: input.studentId, from: input.from, body: input.body, createdAt: now })
    .returning({ id: schema.messages.id });
  return { ok: true, id: row.id };
}

/** Only this student's messages from this sender: a student never sees their family's, nor the other way round. */
export async function listOwnMessages(studentId: string, from: Sender): Promise<OwnMessage[]> {
  const rows = await db
    .select()
    .from(schema.messages)
    .where(and(eq(schema.messages.studentId, studentId), eq(schema.messages.from, from)))
    .orderBy(asc(schema.messages.createdAt), asc(schema.messages.id));
  return rows.map((m) => ({
    id: m.id,
    body: m.body,
    createdAt: m.createdAt.toISOString(),
    readAt: iso(m.readAt),
    reply: m.reply,
    repliedAt: iso(m.repliedAt),
    replyReadAt: iso(m.replyReadAt),
  }));
}

/**
 * The student or the family saw these replies (#346): only their own messages (this student and
 * this sender) that have a reply; it keeps the first time. How many it marked.
 */
export async function markRepliesRead(studentId: string, from: Sender, ids: readonly number[], now = new Date()): Promise<number> {
  if (ids.length === 0) return 0;
  const updated = await db
    .update(schema.messages)
    .set({ replyReadAt: sql`coalesce(${schema.messages.replyReadAt}, ${now.getTime()})` })
    .where(
      and(
        eq(schema.messages.studentId, studentId),
        eq(schema.messages.from, from),
        inArray(schema.messages.id, [...ids]),
        isNotNull(schema.messages.reply),
      ),
    )
    .returning({ id: schema.messages.id });
  return updated.length;
}

/** Every message, the unread ones first and then the newest. */
export async function listInbox(): Promise<InboxMessage[]> {
  const rows = await db
    .select({ message: schema.messages, studentName: schema.students.name })
    .from(schema.messages)
    .innerJoin(schema.students, eq(schema.students.id, schema.messages.studentId))
    .orderBy(sql`${schema.messages.readAt} is not null`, desc(schema.messages.createdAt), desc(schema.messages.id));
  return rows.map(({ message: m, studentName }) => ({
    id: m.id,
    studentId: m.studentId,
    studentName,
    from: m.from,
    body: m.body,
    createdAt: m.createdAt.toISOString(),
    readAt: iso(m.readAt),
    reply: m.reply,
    repliedAt: iso(m.repliedAt),
    replyReadAt: iso(m.replyReadAt),
  }));
}

/** The teacher's reply (it replaces an earlier one, which then is unseen again, #346); it also marks the message as read. */
export async function replyToMessage(id: number, reply: string, now = new Date()): Promise<boolean> {
  const updated = await db
    .update(schema.messages)
    .set({ reply, repliedAt: now, replyReadAt: null, readAt: sql`coalesce(${schema.messages.readAt}, ${now.getTime()})` })
    .where(eq(schema.messages.id, id))
    .returning({ id: schema.messages.id });
  return updated.length > 0;
}

/** Marks it as read (keeps the first time it was read). */
export async function markMessageRead(id: number, now = new Date()): Promise<boolean> {
  const updated = await db
    .update(schema.messages)
    .set({ readAt: sql`coalesce(${schema.messages.readAt}, ${now.getTime()})` })
    .where(eq(schema.messages.id, id))
    .returning({ id: schema.messages.id });
  return updated.length > 0;
}
