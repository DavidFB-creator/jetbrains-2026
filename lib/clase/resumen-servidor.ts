import "server-only";
import { connection } from "next/server";
import { getMisconceptions } from "@/lib/exercises";
import { getClassMap, loadGroupData } from "./datos";
import { getTeachingStatus } from "./explicado-servidor";
import { getLatestPlan } from "./para-manana";
import { buildClassSummary, type ClassSummary } from "./resumen";
import { idiomaContenido } from "@/lib/i18n/servidor";

/** The approved «Para mañana», as the summary shows it. */
export type SummaryPlan = { title: string; type: string; statement: string; code: string; teacherNotes: string | null };

export type ClassSummaryWithPlan = ClassSummary & { plan: SummaryPlan | null };

/**
 * Everything the end-of-class summary needs, read now.
 * Callers with a try/catch must await connection() before it.
 */
export async function getClassSummary(): Promise<ClassSummaryWithPlan> {
  const idioma = await idiomaContenido();
  await connection();
  const [map, misconceptions, { diagnoses, passedAttempts }, marks, plan] = await Promise.all([
    getClassMap(),
    getMisconceptions(idioma),
    loadGroupData(),
    getTeachingStatus(),
    getLatestPlan(),
  ]);
  return {
    ...buildClassSummary({ map, diagnoses, passedAttempts, misconceptions, marks }),
    // Only an approved warm-up: a draft is not something the teacher has decided.
    plan:
      plan?.status === "approved"
        ? {
            title: plan.proposal.title,
            type: plan.proposal.type,
            statement: plan.proposal.statement,
            code: plan.proposal.code,
            teacherNotes: plan.teacherNotes,
          }
        : null,
  };
}
