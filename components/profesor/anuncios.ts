// What a screen reader hears when the panel refreshes (#134): only the changes that
// matter, in one short sentence, never the whole panel or the clock every 3 s.
// Never a student's name: the panel can be projected (#88). In the chosen language (#273).
import { sinCodigo } from "@/components/ui/texto-con-codigo";
import type { T } from "@/lib/i18n/tipos";

const alumnos = (n: number, t: T) => t(n === 1 ? "profesor.anuncios.alumnosUno" : "profesor.anuncios.alumnos", { n });

export type GroupSize = { category: string; name: string; size: number };

/** A group that grows or shrinks, a new one, or one nobody is in any more. */
export function groupChanges(prev: readonly GroupSize[], next: readonly GroupSize[], t: T): string[] {
  const out: string[] = [];
  for (const g of next) {
    const before = prev.find((p) => p.category === g.category);
    if (!before) out.push(t("profesor.anuncios.nuevoGrupo", { nombre: sinCodigo(g.name), alumnos: alumnos(g.size, t) }));
    else if (before.size !== g.size) out.push(t("profesor.anuncios.grupoAhora", { nombre: sinCodigo(g.name), alumnos: alumnos(g.size, t) }));
  }
  for (const p of prev) {
    if (!next.some((g) => g.category === p.category)) out.push(t("profesor.anuncios.grupoVacio", { nombre: sinCodigo(p.name) }));
  }
  return out;
}

export type MarkProgress = { category: string; name: string; explainedAt: string; total: number; solved: number };

/** «2 de 5» going up (or down) after an explanation. A new or removed mark is announced by its button. */
export function markChanges(prev: readonly MarkProgress[], next: readonly MarkProgress[], t: T): string[] {
  const out: string[] = [];
  for (const m of next) {
    const before = prev.find((p) => p.category === m.category && p.explainedAt === m.explainedAt);
    if (before && before.solved !== m.solved) {
      const clave = m.solved === 1 ? "profesor.anuncios.marcaUno" : "profesor.anuncios.marca";
      out.push(t(clave, { nombre: sinCodigo(m.name), resueltos: m.solved, total: m.total }));
    }
  }
  return out;
}

/** A count in a list of the panel («Necesitan apoyo», «Atascados sin pedir ayuda»). */
export function countChange(label: string, prev: number, next: number, t: T): string[] {
  return prev === next ? [] : [t("profesor.anuncios.cuenta", { lista: label, alumnos: alumnos(next, t) })];
}

/** Losing or getting back the connection: the only change of the refresh line worth hearing. */
export function connectionChange(prevError: boolean, nextError: boolean, t: T): string[] {
  if (prevError === nextError) return [];
  return [nextError ? t("profesor.anuncios.sinConexion") : t("profesor.anuncios.conexion")];
}
