// What a screen reader hears when the panel refreshes (#134): only the changes that
// matter, in one short sentence, never the whole panel or the clock every 3 s.
// Never a student's name: the panel can be projected (#88).

const alumnos = (n: number) => `${n} ${n === 1 ? "alumno" : "alumnos"}`;

export type GroupSize = { category: string; name: string; size: number };

/** A group that grows or shrinks, a new one, or one nobody is in any more. */
export function groupChanges(prev: readonly GroupSize[], next: readonly GroupSize[]): string[] {
  const out: string[] = [];
  for (const g of next) {
    const before = prev.find((p) => p.category === g.category);
    if (!before) out.push(`Nuevo error repetido: «${g.name}», ${alumnos(g.size)}`);
    else if (before.size !== g.size) out.push(`«${g.name}»: ahora ${alumnos(g.size)}`);
  }
  for (const p of prev) {
    if (!next.some((g) => g.category === p.category)) out.push(`«${p.name}»: ya no queda nadie`);
  }
  return out;
}

export type MarkProgress = { category: string; name: string; explainedAt: string; total: number; solved: number };

/** «2 de 5» going up (or down) after an explanation. A new or removed mark is announced by its button. */
export function markChanges(prev: readonly MarkProgress[], next: readonly MarkProgress[]): string[] {
  const out: string[] = [];
  for (const m of next) {
    const before = prev.find((p) => p.category === m.category && p.explainedAt === m.explainedAt);
    if (before && before.solved !== m.solved) {
      out.push(
        `«${m.name}»: ${m.solved} de ${m.total} lo ${m.solved === 1 ? "ha" : "han"} resuelto desde la explicación`,
      );
    }
  }
  return out;
}

/** A count in a list of the panel («Necesitan apoyo», «Atascados sin pedir ayuda»). */
export function countChange(label: string, prev: number, next: number): string[] {
  return prev === next ? [] : [`${label}: ahora ${alumnos(next)}`];
}

/** Losing or getting back the connection: the only change of the refresh line worth hearing. */
export function connectionChange(prevError: boolean, nextError: boolean): string[] {
  if (prevError === nextError) return [];
  return [nextError ? "Sin conexión con el servidor: se muestran los últimos datos" : "Conexión recuperada"];
}
