// What an alumnito looks like (#214): a body colour, eyes, an antenna and, maybe, an item per slot.
// Only ids from the catalogue: no free text anywhere.
import { z } from "zod";
import {
  ANTENA_IDS,
  ANTENAS,
  COLOR_IDS,
  COLORES,
  OBJETOS,
  OJOS,
  OJOS_IDS,
  RANURAS,
  colorDe,
  objetoDe,
  type AntenaId,
  type ColorId,
  type OjosId,
  type Ranura,
} from "./catalogo";

export type Apariencia = {
  color: ColorId;
  ojos: OjosId;
  antena: AntenaId;
  sombrero: string | null;
  traje: string | null;
  zapatos: string | null;
};

const NO_ESTA = "No está en el catálogo de los alumnitos.";
const ranura = (r: Ranura) =>
  z
    .string({ error: NO_ESTA })
    .refine((id) => OBJETOS[r].some((o) => o.id === id), NO_ESTA)
    .nullable()
    .default(null);

/** A valid appearance: catalogue ids only, nothing else (an unknown key is an error too). */
export const aparienciaSchema = z.strictObject(
  {
    color: z.enum(COLOR_IDS, { error: "Ese color no está en el catálogo de los alumnitos." }),
    ojos: z.enum(OJOS_IDS, { error: "Esos ojos no están en el catálogo de los alumnitos." }),
    antena: z.enum(ANTENA_IDS, { error: "Esa antena no está en el catálogo de los alumnitos." }),
    sombrero: ranura("sombrero"),
    traje: ranura("traje"),
    zapatos: ranura("zapatos"),
  },
  {
    error: (issue) =>
      issue.code === "unrecognized_keys"
        ? "La apariencia solo lleva color, ojos, antena, sombrero, traje y zapatos."
        : "La apariencia tiene que ser { color, ojos, antena, sombrero, traje, zapatos }.",
  },
);

/** FNV-1a: a small, stable hash, the same on every machine and every run. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/**
 * An appearance taken from any text, always the same for the same text: from the student's id
 * when they haven't chosen one yet, and from the name for the demo's simulated students.
 */
export function aparienciaDesde(semilla: string): Apariencia {
  const h = hash(semilla);
  return {
    color: COLORES[h % COLORES.length].id,
    ojos: OJOS[Math.floor(h / COLORES.length) % OJOS.length].id,
    antena: ANTENAS[Math.floor(h / (COLORES.length * OJOS.length)) % ANTENAS.length].id,
    sombrero: null,
    traje: null,
    zapatos: null,
  };
}

/** The saved one if it is still valid (the catalogue may change), otherwise the student's default. */
export function resolverApariencia(guardada: unknown, studentId: string): Apariencia {
  const parsed = aparienciaSchema.safeParse(guardada);
  return parsed.success ? parsed.data : aparienciaDesde(studentId);
}

/** «Alumnito verde con gorra y botas de agua», for screen readers when it is not decorative. */
export function describirApariencia(a: Apariencia): string {
  const cosas = RANURAS.map((r) => objetoDe(r, a[r])?.nombre).filter((n): n is string => Boolean(n));
  const base = `Alumnito ${colorDe(a.color).nombre}`;
  if (cosas.length === 0) return base;
  const lista = cosas.length === 1 ? cosas[0] : `${cosas.slice(0, -1).join(", ")} y ${cosas.at(-1)}`;
  return `${base} con ${lista}`;
}
