// What a family sees of its child (#198): only the good and the general, read-only. Pure function.
// Never the concrete diagnosis («cree que range(n) incluye n»: half the solution if the student
// sees the family's screen), nor the solution, the hints or the student's code, nor anything of
// other students: no names, no averages, no ranking. Each field is copied by hand on purpose,
// so a new field in an exercise can never slip through.
import type { OfficeHoursStatus } from "@/lib/tutorias/horario";
import type { Exercise, Misconception } from "@/lib/types";

export type FamilySummary = {
  student: { name: string };
  solved: { exerciseId: string; title: string; understood: string }[];
  working: { exerciseId: string; title: string; topic: string; homeTip: string }[];
  lastActivity: string | null;
  officeHours: OfficeHoursStatus;
};

/** Until `contenido` fills temaFamilia and consejoFamilia in errores.json. */
export const GENERIC_TOPIC = "Programas cortos en Python";
export const GENERIC_HOME_TIP =
  "Pídele que te cuente qué hace el programa, línea a línea. Explicarlo en voz alta ayuda a ver dónde se tuerce.";

export function buildFamilySummary(input: {
  studentName: string;
  exercises: readonly Pick<Exercise, "id" | "title" | "targetMisconception" | "entendidoFamilia">[];
  misconceptions: readonly Pick<Misconception, "id" | "temaFamilia" | "consejoFamilia">[];
  /** Only this student's attempts. */
  attempts: readonly { exerciseId: string; passed: boolean }[];
  /** When the student last did something (an attempt or a message to the Tutor), or null. */
  lastActivity: Date | null;
  officeHours: OfficeHoursStatus;
}): FamilySummary {
  const solvedIds = new Set(input.attempts.filter((a) => a.passed).map((a) => a.exerciseId));
  const triedIds = new Set(input.attempts.map((a) => a.exerciseId));
  const byId = new Map(input.misconceptions.map((m) => [m.id, m]));

  const solved: FamilySummary["solved"] = [];
  const working: FamilySummary["working"] = [];
  for (const exercise of input.exercises) {
    if (solvedIds.has(exercise.id)) {
      // What solving it shows (entendidoFamilia, #200); without it, the title says what it was about.
      solved.push({ exerciseId: exercise.id, title: exercise.title, understood: exercise.entendidoFamilia ?? exercise.title });
    } else if (triedIds.has(exercise.id)) {
      const misconception = byId.get(exercise.targetMisconception);
      working.push({
        exerciseId: exercise.id,
        title: exercise.title,
        topic: misconception?.temaFamilia ?? GENERIC_TOPIC,
        homeTip: misconception?.consejoFamilia ?? GENERIC_HOME_TIP,
      });
    }
  }

  return {
    student: { name: input.studentName },
    solved,
    working,
    lastActivity: input.lastActivity?.toISOString() ?? null,
    officeHours: input.officeHours,
  };
}
