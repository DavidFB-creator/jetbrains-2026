// Sort and filter the rows of the class map (#140): pure, no React.
import type { ClassMap } from "@/lib/clase/mapa";
import type { Clave } from "@/lib/i18n/tipos";

export const MAP_SORTS = ["nombre", "atascados", "avance"] as const;
export type MapSort = (typeof MAP_SORTS)[number];

/** The name of each order, in the chosen language (#273). */
export const SORT_LABEL: Record<MapSort, Clave> = {
  nombre: "profesor.orden.nombre",
  atascados: "profesor.orden.atascados",
  avance: "profesor.orden.avance",
};

export type RowStats = {
  /** Cells in `stuck`, with the map's own rule. */
  stuck: number;
  /** Attempts that did not pass: all of an unsolved cell, all but the last of a solved one. */
  failed: number;
  solved: number;
};

export function rowStats(map: ClassMap): Map<string, RowStats> {
  const stats = new Map<string, RowStats>(map.students.map((s) => [s.id, { stuck: 0, failed: 0, solved: 0 }]));
  for (const cell of map.cells) {
    const row = stats.get(cell.studentId);
    if (!row) continue;
    if (cell.state === "stuck") row.stuck++;
    if (cell.state === "solved") {
      row.solved++;
      row.failed += Math.max(0, cell.attempts - 1);
    } else {
      row.failed += cell.attempts;
    }
  }
  return stats;
}

/**
 * Student ids in the chosen order. Ties always end by the name as shown
 * (the alias in projector mode), with numbers in order: «Alumno 2» before «Alumno 10».
 */
export function sortStudents(
  students: readonly { id: string; name: string }[],
  stats: Map<string, RowStats>,
  sort: MapSort,
  shownName: (student: { id: string; name: string }) => string,
): string[] {
  const zero: RowStats = { stuck: 0, failed: 0, solved: 0 };
  const byName = (a: { id: string; name: string }, b: { id: string; name: string }) =>
    shownName(a).localeCompare(shownName(b), "es", { numeric: true });
  return [...students]
    .sort((a, b) => {
      const sa = stats.get(a.id) ?? zero;
      const sb = stats.get(b.id) ?? zero;
      if (sort === "atascados") return sb.stuck - sa.stuck || sb.failed - sa.failed || byName(a, b);
      if (sort === "avance") return sa.solved - sb.solved || byName(a, b);
      return byName(a, b);
    })
    .map((s) => s.id);
}

/** «Solo con algún atascado». */
export function withStuck(ids: readonly string[], stats: Map<string, RowStats>): string[] {
  return ids.filter((id) => (stats.get(id)?.stuck ?? 0) > 0);
}

/**
 * The rows on screen after a refresh, without jumps: the ones that were there keep
 * their place (even if, with the filter on, they are not stuck any more), students
 * who are gone leave, and new ones (a new student, someone newly stuck with the
 * filter on) go at the end in the chosen order. `previous` null: the fresh order.
 */
export function stableRows(
  previous: readonly string[] | null,
  fresh: readonly string[],
  existing: ReadonlySet<string>,
): string[] {
  if (previous === null) return [...fresh];
  const kept = previous.filter((id) => existing.has(id));
  const keptSet = new Set(kept);
  return [...kept, ...fresh.filter((id) => !keptSet.has(id))];
}

/** How many of the rows on screen would move (or leave) if the order were applied again now. */
export function rowsThatWouldMove(current: readonly string[], fresh: readonly string[]): number {
  return current.filter((id, i) => fresh[i] !== id).length;
}

/** Reads the remembered choice; anything unknown falls back to the default. */
export function parseMapView(raw: string | null): { sort: MapSort; onlyStuck: boolean } {
  try {
    const value = JSON.parse(raw ?? "null") as { sort?: unknown; onlyStuck?: unknown } | null;
    const sort = MAP_SORTS.find((s) => s === value?.sort) ?? "nombre";
    return { sort, onlyStuck: value?.onlyStuck === true };
  } catch {
    return { sort: "nombre", onlyStuck: false };
  }
}
