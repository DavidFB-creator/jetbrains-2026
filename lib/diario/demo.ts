// The class diary of the simulated class (#357): pure, safe for the client (no Buffer, no zod).
import type { T } from "@/lib/i18n/tipos";

/**
 * The entry the simulated class writes (scripts/demo-clase-viva.ts and lib/seed/clases), as it is
 * saved: in Spanish, the same in every class already generated.
 */
export const DIARIO_DEMO = "Hoy hemos visto que range(5) cuenta 5 números empezando en 0: del 0 al 4, el 5 no entra.";

/**
 * What an entry says (#357): the teacher's own sentence as they wrote it, but the simulated class's
 * one (not written by anybody) in the language of whoever reads it.
 */
export function textoEntrada(texto: string, t: T): string {
  return texto === DIARIO_DEMO ? t("comun.diarioDemo") : texto;
}
