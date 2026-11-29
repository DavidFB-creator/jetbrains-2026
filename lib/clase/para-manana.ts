import "server-only";
import { desc, eq } from "drizzle-orm";
import { NotEnoughDataError, proposeWarmUp, warmUpSchema, type WarmUp } from "@/lib/ai/analista-manana";
import { getClassGroups } from "@/lib/clase/datos";
import { db, schema } from "@/lib/db";
import { getMisconceptions } from "@/lib/exercises";
import { idiomaContenido } from "@/lib/i18n/servidor";

/** The largest group needs at least this many students: one student alone is not a class pattern. */
export const PLAN_MIN_STUDENTS = 2;

export const PLAN_STATUSES = ["draft", "approved", "discarded"] as const;
export type PlanStatus = (typeof PLAN_STATUSES)[number];

/** A saved «Para mañana». It is only a draft until the teacher approves it; nothing applies it on its own. */
export type SavedPlan = { id: number; proposal: WarmUp; status: PlanStatus; teacherNotes: string | null };

const columns = {
  id: schema.plans.id,
  proposal: schema.plans.proposal,
  status: schema.plans.status,
  teacherNotes: schema.plans.teacherNotes,
};

/** The latest plan whose proposal is valid, or null. */
export async function getLatestPlan(): Promise<SavedPlan | null> {
  const rows = await db.select(columns).from(schema.plans).orderBy(desc(schema.plans.id)).limit(10);
  for (const row of rows) {
    const proposal = warmUpSchema.safeParse(row.proposal);
    if (proposal.success) return { ...row, proposal: proposal.data as WarmUp };
  }
  return null;
}

/**
 * Drafts a warm-up for the largest group and saves it as `draft`.
 * Throws NotEnoughDataError (without calling the AI) when the class data is too thin.
 */
export async function createPlan(): Promise<{ id: number; proposal: WarmUp }> {
  const idioma = await idiomaContenido();
  const groups = await getClassGroups();
  const target = groups[0];
  if (!target) {
    throw new NotEnoughDataError(
      "Todavía no hay errores diagnosticados en la clase, así que no hay nada en lo que basar un calentamiento.",
    );
  }
  if (target.students.length < PLAN_MIN_STUDENTS) {
    throw new NotEnoughDataError(
      `Todavía hay pocos datos: el error más repetido lo tiene ${target.students.length} alumno. ` +
        `Hace falta que al menos ${PLAN_MIN_STUDENTS} alumnos compartan un error para proponer un calentamiento con fundamento.`,
    );
  }
  const misconception = (await getMisconceptions(idioma)).find((m) => m.id === target.category);
  if (!misconception) throw new NotEnoughDataError(`No se encuentra el error típico «${target.category}».`);

  const proposal = await proposeWarmUp({ target, groups, misconception });
  const [row] = await db
    .insert(schema.plans)
    .values({ proposal, status: "draft", teacherNotes: null })
    .returning({ id: schema.plans.id });
  return { id: row.id, proposal };
}

/** The teacher's decision. Omitting `teacherNotes` keeps the saved ones; an empty string clears them. */
export async function updatePlan(id: number, status: PlanStatus, teacherNotes?: string): Promise<"ok" | "not_found"> {
  const [row] = await db.select({ id: schema.plans.id }).from(schema.plans).where(eq(schema.plans.id, id));
  if (!row) return "not_found";
  await db
    .update(schema.plans)
    .set(teacherNotes === undefined ? { status } : { status, teacherNotes: teacherNotes || null })
    .where(eq(schema.plans.id, id));
  return "ok";
}
