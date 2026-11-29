import "server-only";
import { getExercise, getExercises } from "@/lib/exercises";
import { getBanco } from "@/lib/exercises/banco";
import type { Exercise } from "@/lib/types";
import { idiomaContenido } from "@/lib/i18n/servidor";

/**
 * A class exercise or a reto of the bank (#262): what /api/intento, /api/tutor and the
 * Diagnosticador accept. The class comes first; the bank's ids never repeat a class id
 * (lib/exercises/banco/banco.test.ts). Undefined for an id that is in neither.
 */
export async function buscarEjercicio(id: string): Promise<Exercise | undefined> {
  return (await getExercise(id)) ?? (await getReto(id));
}

/** One reto of the bank, or undefined (also for a class exercise). */
export async function getReto(id: string): Promise<Exercise | undefined> {
  const idioma = await idiomaContenido();
  return (await getBanco(idioma)).find((reto) => reto.id === id);
}

/** The ids of the class's exercises: the only ones the teacher's views count. */
export async function idsDeClase(): Promise<Set<string>> {
  return new Set((await getExercises()).map((exercise) => exercise.id));
}
