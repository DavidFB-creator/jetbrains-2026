import type { Exercise } from "@/lib/types";

/**
 * «Otro parecido» (#262): the next reto of the bank that works the same typical error as the
 * exercise just solved, that the student has not solved yet and is not the one on screen.
 * In the bank's order (by file name), so it is always the same one. Null when none is left.
 */
export function elegirParecido(
  banco: readonly Exercise[],
  actual: Pick<Exercise, "id" | "targetMisconception">,
  resueltos: ReadonlySet<string>,
): Exercise | null {
  return (
    banco.find(
      (reto) => reto.targetMisconception === actual.targetMisconception && reto.id !== actual.id && !resueltos.has(reto.id),
    ) ?? null
  );
}

/**
 * Only the rows of the class's exercises: the bank's retos do not count in the teacher's map,
 * groups, «Para mañana» or the student file (#262). They are extra practice, not class work.
 */
export function soloDeClase<T extends { exerciseId: string }>(rows: readonly T[], idsDeClase: ReadonlySet<string>): T[] {
  return rows.filter((row) => idsDeClase.has(row.exerciseId));
}
