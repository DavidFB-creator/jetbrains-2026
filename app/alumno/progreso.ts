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
