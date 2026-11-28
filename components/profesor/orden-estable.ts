/**
 * Keeps cards in a stable order while the page is open, so a card the teacher
 * is looking at never jumps when its number changes.
 *
 * - First time (`previous` is null): the order that `items` already have
 *   (the API sorts groups by size).
 * - Later: items keep their previous position; new ones go at the end in the
 *   order they come; items that are gone disappear.
 *
 * Returns the items in that order and the order (keys) to remember.
 */
export function stableOrder<T>(
  previous: readonly string[] | null,
  items: readonly T[],
  keyOf: (item: T) => string,
): { items: T[]; order: string[] } {
  if (previous === null) return { items: [...items], order: items.map(keyOf) };

  const byKey = new Map(items.map((item) => [keyOf(item), item]));
  const kept = previous.filter((key) => byKey.has(key));
  const keptSet = new Set(kept);
  const added = items.map(keyOf).filter((key) => !keptSet.has(key));
  const order = [...kept, ...added];
  return { items: order.map((key) => byKey.get(key)!), order };
}

/** Same keys in the same order. */
export function sameOrder(a: readonly string[] | null, b: readonly string[]): boolean {
  return a !== null && a.length === b.length && a.every((key, i) => key === b[i]);
}
