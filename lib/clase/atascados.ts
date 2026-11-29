// «Atascados sin pedir ayuda» (#108, #122): pure calculation, no database.
// Only for this notice: someone who keeps trying and failing without asking. That is
// 3 failed attempts or more in the same exercise (the map's number), not solved, and
// no message of theirs to the Tutor in it. The map's 5-minute rule is left out on
// purpose (#122): an exercise left half done is not «not asking», and with that rule
// the notice filled up 5 minutes after the class started. Time plays no part here, so
// the list is the same at minute 0 and at minute 15. The map and «Necesitan apoyo»
// keep their own rule.
import type { Misconception } from "@/lib/types";
import type { T } from "@/lib/i18n/tipos";
import { tDe } from "@/lib/i18n/traducir";
import { STUCK_MIN_FAILED_ATTEMPTS, type MapAttempt, type MapExercise, type MapStudent } from "./mapa";

/** Only who wrote: the Tutor's own messages do not count as asking. */
export type HelpMessage = { studentId: string; exerciseId: string; role: "student" | "tutor" };
export type LatestDiagnosis = { id: number; studentId: string; exerciseId: string; category: string };

export type StuckExercise = {
  exerciseId: string;
  title: string;
  /** Its 3rd failed attempt: since then it counts for the notice. */
  stuckSince: string;
  /** Readable name of the latest diagnosis in that exercise, if any. */
  diagnosis: string | null;
};

export type StuckWithoutHelp = { student: MapStudent; exercises: StuckExercise[] };

/** The moment of the 3rd failed attempt, or null with fewer failures or once it is solved. */
export function stuckSince(attempts: readonly MapAttempt[]): Date | null {
  if (attempts.some((a) => a.passed)) return null;
  const times = attempts.map((a) => a.createdAt.getTime()).sort((a, b) => a - b);
  return times.length >= STUCK_MIN_FAILED_ATTEMPTS ? new Date(times[STUCK_MIN_FAILED_ATTEMPTS - 1]) : null;
}

const key = (studentId: string, exerciseId: string) => `${studentId}\u0000${exerciseId}`;

/**
 * Students who failed the same exercise 3 times or more, have not solved it and
 * have not written to the Tutor in it. Each student's exercises go longest first
 * (by the 3rd failure), and students are sorted by their longest one.
 */
export function buildStuckWithoutHelp(input: {
  students: readonly MapStudent[];
  exercises: readonly MapExercise[];
  attempts: readonly MapAttempt[];
  messages: readonly HelpMessage[];
  diagnoses: readonly LatestDiagnosis[];
  misconceptions: readonly Misconception[];
  /** The teacher's language for «Otro error» (#273); Spanish by default. */
  t?: T;
}): StuckWithoutHelp[] {
  const t = input.t ?? tDe("es");
  const byCell = new Map<string, MapAttempt[]>();
  for (const a of input.attempts)
    byCell.set(key(a.studentId, a.exerciseId), [...(byCell.get(key(a.studentId, a.exerciseId)) ?? []), a]);
  const asked = new Set(input.messages.filter((m) => m.role === "student").map((m) => key(m.studentId, m.exerciseId)));
  const latest = new Map<string, LatestDiagnosis>();
  for (const d of input.diagnoses) {
    const previous = latest.get(key(d.studentId, d.exerciseId));
    if (!previous || d.id > previous.id) latest.set(key(d.studentId, d.exerciseId), d);
  }
  const nameOf = (category: string) =>
    input.misconceptions.find((m) => m.id === category)?.name ?? t("profesor.comun.otroError");

  const result: StuckWithoutHelp[] = [];
  for (const student of input.students) {
    const exercises: StuckExercise[] = [];
    for (const exercise of input.exercises) {
      const k = key(student.id, exercise.id);
      const since = stuckSince(byCell.get(k) ?? []);
      if (!since || asked.has(k)) continue;
      const diagnosis = latest.get(k);
      exercises.push({
        exerciseId: exercise.id,
        title: exercise.title,
        stuckSince: since.toISOString(),
        diagnosis: diagnosis ? nameOf(diagnosis.category) : null,
      });
    }
    if (exercises.length === 0) continue;
    // ISO strings of the same format sort like the dates they hold.
    exercises.sort((a, b) => a.stuckSince.localeCompare(b.stuckSince));
    result.push({ student, exercises });
  }
  return result.sort((a, b) => a.exercises[0].stuckSince.localeCompare(b.exercises[0].stuckSince));
}
