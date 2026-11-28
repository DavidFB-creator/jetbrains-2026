/**
 * The exercise to show: the one the student picked in the list if it exists,
 * otherwise the first one they have not solved. `null` when everything is solved.
 */
export function pickCurrentExercise<T extends { id: string }>(
  exercises: readonly T[],
  solvedIds: ReadonlySet<string>,
  requestedId?: string,
): T | null {
  if (requestedId) {
    const requested = exercises.find((exercise) => exercise.id === requestedId);
    if (requested) return requested;
  }
  return exercises.find((exercise) => !solvedIds.has(exercise.id)) ?? null;
}

/**
 * The next unsolved exercise after `currentId`, wrapping around to the start
 * of the list. Never `currentId` itself. `null` if there is none.
 */
export function nextUnsolvedExercise<T extends { id: string }>(
  exercises: readonly T[],
  solvedIds: ReadonlySet<string>,
  currentId: string,
): T | null {
  const start = exercises.findIndex((exercise) => exercise.id === currentId);
  for (let step = 1; step < exercises.length; step++) {
    const exercise = exercises[(start + step) % exercises.length];
    if (exercise.id !== currentId && !solvedIds.has(exercise.id)) return exercise;
  }
  return null;
}
