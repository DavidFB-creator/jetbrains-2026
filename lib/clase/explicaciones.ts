import "server-only";
import { desc, eq } from "drizzle-orm";
import { proposeExplanations } from "@/lib/ai/analista";
import { getClassGroups } from "@/lib/clase/datos";
import { db, schema } from "@/lib/db";
import { getMisconceptions } from "@/lib/exercises";
import type { ExplanationOption, MisconceptionId } from "@/lib/types";
import { idiomaContenido } from "@/lib/i18n/servidor";

/** A saved proposal. `chosenIndex` stays null until the teacher picks one: the AI never does. */
export type SavedExplanation = {
  id: number;
  category: MisconceptionId | "other";
  options: ExplanationOption[];
  chosenIndex: number | null;
  editedText: string | null;
};

export class UnknownMisconceptionError extends Error {
  constructor(category: string) {
    super(`No existe el error típico «${category}».`);
    this.name = "UnknownMisconceptionError";
  }
}

const columns = {
  id: schema.explanations.id,
  category: schema.explanations.category,
  options: schema.explanations.options,
  chosenIndex: schema.explanations.chosenIndex,
  editedText: schema.explanations.editedText,
};

/** The latest proposal of each category (the one the teacher sees). */
export async function getLatestExplanations(): Promise<Partial<Record<string, SavedExplanation>>> {
  const rows = await db.select(columns).from(schema.explanations).orderBy(desc(schema.explanations.id));
  const latest: Partial<Record<string, SavedExplanation>> = {};
  for (const row of rows) latest[row.category] ??= row;
  return latest;
}

/** Asks the Analista for 2–3 explanations of `category` and saves them, with nothing chosen. */
export async function createExplanation(category: MisconceptionId): Promise<{ id: number; options: ExplanationOption[] }> {
  const idioma = await idiomaContenido();
  const [misconceptions, groups] = await Promise.all([getMisconceptions(idioma), getClassGroups()]);
  const misconception = misconceptions.find((m) => m.id === category);
  if (!misconception) throw new UnknownMisconceptionError(category);
  const group = groups.find((g) => g.category === category);

  const options = await proposeExplanations({
    misconception,
    studentCount: group?.students.length ?? 0,
    examples: group?.examples ?? [],
  });
  const [row] = await db
    .insert(schema.explanations)
    .values({ category, options, chosenIndex: null, editedText: null })
    .returning({ id: schema.explanations.id });
  return { id: row.id, options };
}

/**
 * Saves the teacher's choice. `editedText` equal to the chosen option (or missing)
 * is stored as null: there is no edit.
 */
export async function chooseExplanation(
  id: number,
  chosenIndex: number,
  editedText?: string,
): Promise<"ok" | "not_found" | "bad_index"> {
  const [row] = await db.select(columns).from(schema.explanations).where(eq(schema.explanations.id, id));
  if (!row) return "not_found";
  const option = row.options[chosenIndex];
  if (!option) return "bad_index";
  const edited = editedText !== undefined && editedText !== option.text ? editedText : null;
  await db
    .update(schema.explanations)
    .set({ chosenIndex, editedText: edited })
    .where(eq(schema.explanations.id, id));
  return "ok";
}
