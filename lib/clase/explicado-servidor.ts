import "server-only";
import { and, desc, eq, isNotNull } from "drizzle-orm";
import { connection } from "next/server";
import { db, schema } from "@/lib/db";
import { getMisconceptions } from "@/lib/exercises";
import type { ExplanationStyle, MisconceptionId } from "@/lib/types";
import { loadGroupData } from "./datos";
import { teachingProgress, type TeachingMark } from "./explicado";
import { activeDiagnoses, groupMembers } from "./grupos";
import { idiomaContenido } from "@/lib/i18n/servidor";

/** What the teacher sees on a group card after «Lo he explicado». */
export type TeachingStatus = {
  category: MisconceptionId | "other";
  name: string; // readable name from errores.json
  explainedAt: string; // ISO
  explanation: { style: ExplanationStyle; text: string } | null; // the chosen one, if any
  total: number; // students in the group when explaining
  solved: number; // of them, how many solved it afterwards
};

export class EmptyGroupError extends Error {
  constructor() {
    super("Ahora mismo no hay ningún alumno en ese grupo.");
    this.name = "EmptyGroupError";
  }
}

/** Every mark, for the student file and the progress. */
export async function loadTeachingMarks(): Promise<TeachingMark[]> {
  const t = schema.teachingMarks;
  return db
    .select({ id: t.id, category: t.category, members: t.members, createdAt: t.createdAt })
    .from(t)
    .orderBy(t.id);
}

/** Progress of every active mark. Always read at request time. */
export async function getTeachingStatus(): Promise<TeachingStatus[]> {
  const idioma = await idiomaContenido();
  await connection();
  const t = schema.teachingMarks;
  const e = schema.explanations;
  const [misconceptions, rows, { passedAttempts }] = await Promise.all([
    getMisconceptions(idioma),
    db
      .select({
        id: t.id,
        category: t.category,
        members: t.members,
        createdAt: t.createdAt,
        options: e.options,
        chosenIndex: e.chosenIndex,
        editedText: e.editedText,
      })
      .from(t)
      .leftJoin(e, eq(e.id, t.explanationId))
      .orderBy(t.id),
    loadGroupData(),
  ]);
  return rows.map((row) => {
    const chosen = row.options && row.chosenIndex !== null ? row.options[row.chosenIndex] : undefined;
    return {
      category: row.category,
      name: misconceptions.find((m) => m.id === row.category)?.name ?? row.category,
      explainedAt: row.createdAt.toISOString(),
      explanation: chosen ? { style: chosen.style, text: row.editedText ?? chosen.text } : null,
      ...teachingProgress(row, passedAttempts),
    };
  });
}

/**
 * «Lo he explicado»: saves now as the moment the teacher explained `category`,
 * with the group as it is now and the chosen explanation, if any. Replaces an
 * earlier mark of the same category.
 */
export async function markExplained(category: MisconceptionId): Promise<void> {
  const { diagnoses, passedAttempts } = await loadGroupData();
  const members = groupMembers(activeDiagnoses(diagnoses, passedAttempts), category);
  if (members.length === 0) throw new EmptyGroupError();

  const e = schema.explanations;
  const [chosen] = await db
    .select({ id: e.id })
    .from(e)
    .where(and(eq(e.category, category), isNotNull(e.chosenIndex)))
    .orderBy(desc(e.id))
    .limit(1);

  await db.transaction(async (tx) => {
    await tx.delete(schema.teachingMarks).where(eq(schema.teachingMarks.category, category));
    await tx.insert(schema.teachingMarks).values({ category, members, explanationId: chosen?.id ?? null });
  });
}

/** Undoes the mark of `category`. Returns false if there was none. */
export async function unmarkExplained(category: MisconceptionId): Promise<boolean> {
  const deleted = await db
    .delete(schema.teachingMarks)
    .where(eq(schema.teachingMarks.category, category))
    .returning({ id: schema.teachingMarks.id });
  return deleted.length > 0;
}
