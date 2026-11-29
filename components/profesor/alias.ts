// Projector mode (#79): pure part, no React or browser. Stable aliases
// («Alumno 1», «Alumno 2»…) so a projected panel never shows real names.

/** Student id → alias number. */
export type AliasTable = Readonly<Record<string, number>>;

/**
 * Adds a number for each id that has none yet, after the highest one.
 * Existing aliases never change, so they survive refreshes and reorders.
 * New ids are numbered in id order (random uuids), not in the order they come
 * (alphabetical by name in the map), so a number does not hint at the name.
 */
export function assignAliases(table: AliasTable, ids: readonly string[]): AliasTable {
  const missing = [...new Set(ids)].filter((id) => !(id in table)).sort();
  if (missing.length === 0) return table;
  let next = Math.max(0, ...Object.values(table)) + 1;
  const result: Record<string, number> = { ...table };
  for (const id of missing) result[id] = next++;
  return result;
}

export const aliasLabel = (n: number, plantilla = "Alumno {n}") => plantilla.replace("{n}", String(n));

/** Replaces every appearance of `name` (ignoring case) in a free text with `alias`. */
export function hideName(text: string, name: string, alias: string): string {
  const trimmed = name.trim();
  if (!trimmed) return text;
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return text.replace(new RegExp(escaped, "giu"), alias);
}

/** Parses a stored table, dropping anything that is not `{ [id]: positive integer }`. */
export function parseAliasTable(raw: string | null): AliasTable {
  if (!raw) return {};
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(
      Object.entries(value).filter(([, n]) => Number.isInteger(n) && (n as number) > 0),
    ) as AliasTable;
  } catch {
    return {};
  }
}
