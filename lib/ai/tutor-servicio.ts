import "server-only";
import { and, asc, count, desc, eq, gt, isNotNull } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { getMisconceptions } from "@/lib/exercises";
import type { Diagnosis, Exercise } from "@/lib/types";
import { generateTutorReply, type TutorModel, type TutorReply } from "./tutor";
import { nextHintLevel, TUTOR_OPENING, type HintLevel } from "./tutor-escalera";

export type TutorDeps = {
  model: TutorModel;
  /**
   * Diagnoses the student again, now with their new message, saves it and
   * returns the current diagnosis (core's diagnoseStudent, T07).
   */
  diagnose: (studentId: string, exerciseId: string) => Promise<Diagnosis | null>;
};

export type ConversationMessage = { role: "student" | "tutor"; text: string; hintLevel: number | null };

/** The conversation of a student about one exercise, oldest first. */
export async function getConversation(studentId: string, exerciseId: string): Promise<ConversationMessage[]> {
  return db
    .select({ role: schema.tutorMessages.role, text: schema.tutorMessages.text, hintLevel: schema.tutorMessages.hintLevel })
    .from(schema.tutorMessages)
    .where(and(eq(schema.tutorMessages.studentId, studentId), eq(schema.tutorMessages.exerciseId, exerciseId)))
    .orderBy(asc(schema.tutorMessages.id));
}

/** Latest stored diagnosis: the student's memory when diagnosing again is not possible. */
async function latestDiagnosis(studentId: string, exerciseId: string): Promise<Diagnosis | null> {
  const [row] = await db
    .select({
      category: schema.diagnoses.category,
      confidence: schema.diagnoses.confidence,
      evidence: schema.diagnoses.evidence,
    })
    .from(schema.diagnoses)
    .where(and(eq(schema.diagnoses.studentId, studentId), eq(schema.diagnoses.exerciseId, exerciseId)))
    .orderBy(desc(schema.diagnoses.id))
    .limit(1);
  return row ?? null;
}

/** Hint level of the next reply: up one step only if the student failed again since the last hint. */
async function hintLevelFor(studentId: string, exerciseId: string): Promise<HintLevel> {
  const [lastHint] = await db
    .select({ hintLevel: schema.tutorMessages.hintLevel, createdAt: schema.tutorMessages.createdAt })
    .from(schema.tutorMessages)
    .where(
      and(
        eq(schema.tutorMessages.studentId, studentId),
        eq(schema.tutorMessages.exerciseId, exerciseId),
        eq(schema.tutorMessages.role, "tutor"),
        isNotNull(schema.tutorMessages.hintLevel),
      ),
    )
    .orderBy(desc(schema.tutorMessages.id))
    .limit(1);
  if (!lastHint) return nextHintLevel(null, 0);

  const [{ failed }] = await db
    .select({ failed: count() })
    .from(schema.attempts)
    .where(
      and(
        eq(schema.attempts.studentId, studentId),
        eq(schema.attempts.exerciseId, exerciseId),
        eq(schema.attempts.passed, false),
        gt(schema.attempts.createdAt, lastHint.createdAt),
      ),
    );
  return nextHintLevel(lastHint.hintLevel as HintLevel, failed);
}

async function lastAttempt(studentId: string, exerciseId: string) {
  const [row] = await db
    .select({ answer: schema.attempts.answer, output: schema.attempts.output, passed: schema.attempts.passed })
    .from(schema.attempts)
    .where(and(eq(schema.attempts.studentId, studentId), eq(schema.attempts.exerciseId, exerciseId)))
    .orderBy(desc(schema.attempts.id))
    .limit(1);
  return row ?? null;
}

/**
 * POST /api/tutor: saves the student's message, diagnoses again, answers with
 * the hint of the right level (never the solution) and saves the answer.
 */
export async function answerStudent(
  input: { studentId: string; exercise: Exercise; message: string },
  deps: TutorDeps,
): Promise<TutorReply> {
  const { studentId, exercise, message } = input;
  const [level, previous, before] = await Promise.all([
    hintLevelFor(studentId, exercise.id),
    getConversation(studentId, exercise.id),
    lastAttempt(studentId, exercise.id),
  ]);

  // The student is answering the opening question the chat showed after a failure: keep it.
  if (previous.length === 0 && before && !before.passed) {
    await db
      .insert(schema.tutorMessages)
      .values({ studentId, exerciseId: exercise.id, role: "tutor", text: TUTOR_OPENING });
  }
  await db.insert(schema.tutorMessages).values({ studentId, exerciseId: exercise.id, role: "student", text: message });

  // Without AI, or if it fails, the latest stored diagnosis is still the student's memory.
  const diagnosis =
    (await deps.diagnose(studentId, exercise.id).catch(() => null)) ?? (await latestDiagnosis(studentId, exercise.id));
  const [conversation, misconceptions] = await Promise.all([
    getConversation(studentId, exercise.id),
    getMisconceptions(),
  ]);

  const reply = await generateTutorReply(
    {
      exercise,
      hintLevel: level,
      diagnosis,
      misconceptionName: misconceptions.find((m) => m.id === diagnosis?.category)?.name ?? null,
      lastAttempt: before,
      conversation,
    },
    deps.model,
  );

  await db.insert(schema.tutorMessages).values({
    studentId,
    exerciseId: exercise.id,
    role: "tutor",
    text: reply.reply,
    hintLevel: reply.hintLevel,
  });
  return reply;
}
