// «Atascados sin pedir ayuda» (#108): pure calculation, no database.
// «Atascado» is exactly the map's `stuck` (cellState); «sin pedir ayuda» means
// the student has not written to the Tutor in that exercise.
import type { Misconception } from "@/lib/types";
import {
  cellState,
  STUCK_AFTER_MS,
  STUCK_MIN_FAILED_ATTEMPTS,
  type MapAttempt,
  type MapExercise,
  type MapStudent,
} from "./mapa";

/** Only who wrote: the Tutor's own messages do not count as asking. */
export type HelpMessage = { studentId: string; exerciseId: string; role: "student" | "tutor" };
export type LatestDiagnosis = { id: number; studentId: string; exerciseId: string; category: string };

export type StuckExercise = {
  exerciseId: string;
  title: string;
  /** When the cell became `stuck`: its 3rd failed attempt or 5 minutes after the first, whichever came first. */
  stuckSince: string;
  /** Readable name of the latest diagnosis in that exercise, if any. */
  diagnosis: string | null;
};

export type StuckWithoutHelp = { student: MapStudent; exercises: StuckExercise[] };

/** The moment a cell turned `stuck`, with the same two rules as `cellState`. */
export function stuckSince(attempts: readonly MapAttempt[]): Date {
  const times = attempts.map((a) => a.createdAt.getTime()).sort((a, b) => a - b);
  const byTime = times[0] + STUCK_AFTER_MS;
  const byAttempts = times.length >= STUCK_MIN_FAILED_ATTEMPTS ? times[STUCK_MIN_FAILED_ATTEMPTS - 1] : Infinity;
  return new Date(Math.min(byTime, byAttempts));
}

const key = (studentId: string, exerciseId: string) => `${studentId}\u0000${exerciseId}`;

/**
 * Students with at least one `stuck` exercise where they have not written to
 * the Tutor. Each student's exercises go longest-stuck first, and students are
 * sorted by their longest one.
 */
export function buildStuckWithoutHelp(input: {
  students: readonly MapStudent[];
  exercises: readonly MapExercise[];
  attempts: readonly MapAttempt[];
  messages: readonly HelpMessage[];
  diagnoses: readonly LatestDiagnosis[];
  misconceptions: readonly Misconception[];
  now: Date;
}): StuckWithoutHelp[] {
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
    input.misconceptions.find((m) => m.id === category)?.name ?? "Otro error (fuera de la lista)";

  const result: StuckWithoutHelp[] = [];
  for (const student of input.students) {
    const exercises: StuckExercise[] = [];
    for (const exercise of input.exercises) {
      const k = key(student.id, exercise.id);
      const attempts = byCell.get(k) ?? [];
      if (cellState(attempts, input.now) !== "stuck" || asked.has(k)) continue;
      const diagnosis = latest.get(k);
      exercises.push({
        exerciseId: exercise.id,
        title: exercise.title,
        stuckSince: stuckSince(attempts).toISOString(),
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
