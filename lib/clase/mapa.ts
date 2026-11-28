// Live class map (T10): pure calculation, no database. The route
// GET /api/clase/mapa loads the data and calls `buildClassMap`.
import type { CellState } from "@/lib/types";

/** A cell is `stuck` with this many failed attempts or more and nothing passed. */
export const STUCK_MIN_FAILED_ATTEMPTS = 3;
/** A cell is `stuck` when this much time has passed since its first attempt and nothing passed. */
export const STUCK_AFTER_MS = 5 * 60 * 1000;
/** A student needs support with this many `stuck` exercises or more. */
export const NEEDS_SUPPORT_MIN_STUCK = 2;
/** A student is ahead when every exercise is solved within this many attempts («a la primera o casi»). */
export const AHEAD_MAX_ATTEMPTS_PER_EXERCISE = 2;

export type MapStudent = { id: string; name: string };
export type MapExercise = { id: string; title: string };
export type MapAttempt = { studentId: string; exerciseId: string; passed: boolean; createdAt: Date };

export type MapCell = { studentId: string; exerciseId: string; state: CellState; attempts: number };

export type ClassMap = {
  students: MapStudent[];
  exercises: MapExercise[];
  cells: MapCell[];
  needsSupport: MapStudent[];
  ahead: MapStudent[];
};

/** State of one student × exercise cell from its attempts (any order). */
export function cellState(attempts: readonly MapAttempt[], now: Date): CellState {
  if (attempts.length === 0) return "not_started";
  if (attempts.some((a) => a.passed)) return "solved";
  const first = Math.min(...attempts.map((a) => a.createdAt.getTime()));
  if (attempts.length >= STUCK_MIN_FAILED_ATTEMPTS || now.getTime() - first > STUCK_AFTER_MS) return "stuck";
  return "in_progress";
}

/** Attempts up to and including the first one that passed, or `null` if none passed. */
function attemptsToSolve(attempts: readonly MapAttempt[]): number | null {
  const sorted = [...attempts].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const index = sorted.findIndex((a) => a.passed);
  return index === -1 ? null : index + 1;
}

const key = (studentId: string, exerciseId: string) => `${studentId}\u0000${exerciseId}`;

/**
 * One cell per student and exercise, in the order given, plus the two lists.
 * Attempts for unknown students or exercises are ignored.
 */
export function buildClassMap(input: {
  students: readonly MapStudent[];
  exercises: readonly MapExercise[];
  attempts: readonly MapAttempt[];
  now: Date;
}): ClassMap {
  const { students, exercises, now } = input;
  const byCell = new Map<string, MapAttempt[]>();
  for (const attempt of input.attempts) {
    const k = key(attempt.studentId, attempt.exerciseId);
    const list = byCell.get(k);
    if (list) list.push(attempt);
    else byCell.set(k, [attempt]);
  }

  const cells: MapCell[] = [];
  const needsSupport: MapStudent[] = [];
  const ahead: MapStudent[] = [];

  for (const student of students) {
    let stuck = 0;
    let solvedQuickly = 0;
    for (const exercise of exercises) {
      const attempts = byCell.get(key(student.id, exercise.id)) ?? [];
      const state = cellState(attempts, now);
      cells.push({ studentId: student.id, exerciseId: exercise.id, state, attempts: attempts.length });
      if (state === "stuck") stuck++;
      const toSolve = attemptsToSolve(attempts);
      if (toSolve !== null && toSolve <= AHEAD_MAX_ATTEMPTS_PER_EXERCISE) solvedQuickly++;
    }
    if (stuck >= NEEDS_SUPPORT_MIN_STUCK) needsSupport.push(student);
    if (exercises.length > 0 && solvedQuickly === exercises.length) ahead.push(student);
  }

  return { students: [...students], exercises: [...exercises], cells, needsSupport, ahead };
}
