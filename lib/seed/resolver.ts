/**
 * `seed:clase -- --resolver N`: which students of a group solve their pending exercises
 * during the demo (pure: works on what /api/clase/grupos and /api/clase/mapa return).
 */

export type ApiGroup = { category: string; name: string; students: { id: string; name: string }[] };
export type ApiCell = { studentId: string; exerciseId: string; state: string; attempts: number };

export type Resolution = {
  category: string;
  name: string;
  students: { id: string; name: string; exerciseIds: string[] }[];
};

/**
 * Picks up to `n` students of the group (`category`, or the biggest one) with their
 * attempted but unsolved exercises. Students with fewer stuck exercises go first, so
 * «Necesitan apoyo» keeps its students while the group shrinks.
 */
export function pickToResolve(groups: ApiGroup[], cells: ApiCell[], n: number, category?: string): Resolution | null {
  const group = category ? groups.find((g) => g.category === category) : groups[0];
  if (!group) return null;
  const candidates = group.students
    .map((student) => {
      const open = cells.filter(
        (c) => c.studentId === student.id && c.attempts > 0 && (c.state === "in_progress" || c.state === "stuck"),
      );
      return {
        ...student,
        exerciseIds: open.map((c) => c.exerciseId),
        stuck: open.filter((c) => c.state === "stuck").length,
      };
    })
    .filter((s) => s.exerciseIds.length > 0)
    .sort((a, b) => a.stuck - b.stuck || a.name.localeCompare(b.name, "es"));
  return {
    category: group.category,
    name: group.name,
    students: candidates.slice(0, n).map(({ id, name, exerciseIds }) => ({ id, name, exerciseIds })),
  };
}
