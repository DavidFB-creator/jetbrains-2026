// End-of-class summary (#101): pure calculation, no database. It reuses the
// map (figures, support/ahead), the groups (who still has each error) and the
// «Lo he explicado» marks, so the numbers are the same as in the panel.
import type { Misconception, MisconceptionId } from "@/lib/types";
import { activeDiagnoses, GROUP_MIN_CONFIDENCE, groupMembers, type GroupDiagnosis, type PassedAttempt } from "./grupos";
import type { ClassMap, MapStudent } from "./mapa";

/** Progress of a «Lo he explicado» mark, as GET /api/clase/explicado gives it. */
export type SummaryMark = { category: string; explainedAt: string; total: number; solved: number };

export type SummaryError = {
  category: MisconceptionId;
  name: string;
  /** Students who had this error at some point today. */
  had: number;
  /** Students who still have it (the size of its group now). */
  still: number;
  mark: { explainedAt: string; total: number; solved: number } | null;
};

export type SummaryStudent = {
  id: string;
  name: string;
  solved: number;
  /** The exercise that cost them most: unsolved first, then the most attempts. Null if they did not start. */
  hardest: { title: string; attempts: number; solved: boolean } | null;
  /** Their most repeated diagnosed error, if any. */
  error: string | null;
};

export type ClassSummary = {
  students: number;
  exercises: number;
  /** Solved student × exercise cells, out of students × exercises. */
  solved: number;
  needsSupport: MapStudent[];
  ahead: MapStudent[];
  errors: SummaryError[];
  perStudent: SummaryStudent[];
};

const counts = (d: GroupDiagnosis) => d.category !== "other" && d.confidence >= GROUP_MIN_CONFIDENCE;

export function buildClassSummary(input: {
  map: ClassMap;
  diagnoses: readonly GroupDiagnosis[];
  passedAttempts: readonly PassedAttempt[];
  misconceptions: readonly Misconception[];
  marks: readonly SummaryMark[];
}): ClassSummary {
  const { map, misconceptions } = input;
  const nameOf = (category: string) => misconceptions.find((m) => m.id === category)?.name ?? category;
  const diagnoses = input.diagnoses.filter(counts);
  const active = activeDiagnoses(input.diagnoses, input.passedAttempts);

  const errors: SummaryError[] = [];
  for (const misconception of misconceptions) {
    const had = new Set(diagnoses.filter((d) => d.category === misconception.id).map((d) => d.studentId)).size;
    if (had === 0) continue;
    const mark = input.marks.find((m) => m.category === misconception.id);
    errors.push({
      category: misconception.id,
      name: misconception.name,
      had,
      still: groupMembers(active, misconception.id).length,
      mark: mark ? { explainedAt: mark.explainedAt, total: mark.total, solved: mark.solved } : null,
    });
  }
  // Stable sort: equal counts keep the closed-list order.
  errors.sort((a, b) => b.had - a.had || b.still - a.still);

  const titleOf = new Map(map.exercises.map((e) => [e.id, e.title]));
  // Alphabetical as a reader expects it («Álvaro» next to «Adrián», not after «Z»).
  const alphabetical = [...map.students].sort((a, b) => a.name.localeCompare(b.name, "es"));
  const perStudent = alphabetical.map((student): SummaryStudent => {
    const cells = map.cells.filter((c) => c.studentId === student.id);
    const started = cells
      .filter((c) => c.attempts > 0)
      .sort((a, b) => Number(a.state === "solved") - Number(b.state === "solved") || b.attempts - a.attempts);
    const hardest = started[0];
    return {
      id: student.id,
      name: student.name,
      solved: cells.filter((c) => c.state === "solved").length,
      hardest: hardest
        ? { title: titleOf.get(hardest.exerciseId) ?? hardest.exerciseId, attempts: hardest.attempts, solved: hardest.state === "solved" }
        : null,
      error: mostRepeated(diagnoses.filter((d) => d.studentId === student.id), nameOf),
    };
  });

  return {
    students: map.students.length,
    exercises: map.exercises.length,
    solved: map.cells.filter((c) => c.state === "solved").length,
    needsSupport: map.needsSupport,
    ahead: map.ahead,
    errors,
    perStudent,
  };
}

/** The category diagnosed most often; a tie goes to the most recent one. */
function mostRepeated(diagnoses: readonly GroupDiagnosis[], nameOf: (category: string) => string): string | null {
  const byCategory = new Map<string, { n: number; last: number }>();
  for (const d of diagnoses) {
    const entry = byCategory.get(d.category) ?? { n: 0, last: 0 };
    byCategory.set(d.category, { n: entry.n + 1, last: Math.max(entry.last, d.id) });
  }
  const best = [...byCategory].sort(([, a], [, b]) => b.n - a.n || b.last - a.last)[0];
  return best ? nameOf(best[0]) : null;
}
