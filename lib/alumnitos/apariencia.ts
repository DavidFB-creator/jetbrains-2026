// What a student's Kodee looks like (#214): a body colour and, maybe, one item per slot.
// Only ids from the catalogue: no free text anywhere.
import { z } from "zod";
import { COLOR_IDS, COLORES, OBJETOS, RANURAS, colorDe, objetoDe, type ColorId, type Ranura } from "./catalogo";

export type Apariencia = {
  color: ColorId;
  sombrero: string | null;
  cuello: string | null;
  zapatos: string | null;
  mano: string | null;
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
    sombrero: ranura("sombrero"),
    cuello: ranura("cuello"),
    zapatos: ranura("zapatos"),
    mano: ranura("mano"),
  },
  {
    error: (issue) =>
      issue.code === "unrecognized_keys"
        ? "La apariencia solo lleva color, sombrero, cuello, zapatos y mano."
        : "La apariencia tiene que ser { color, sombrero, cuello, zapatos, mano }.",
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
 * when they haven't chosen one yet, and from the name for the demo's simulated students. With the
 * costumes, it also picks (or not) one item of each slot.
 */
export function aparienciaDesde(semilla: string): Apariencia {
  const h = hash(semilla);
  const pick = (r: Ranura, k: number) => {
    const items = OBJETOS[r];
    const n = Math.floor(h / (COLORES.length * 7 ** k)) % (items.length + 1); // + 1: none
    return n < items.length ? items[n].id : null;
  };
  return {
    color: COLORES[h % COLORES.length].id,
    sombrero: pick("sombrero", 0),
    cuello: pick("cuello", 1),
    zapatos: pick("zapatos", 2),
    mano: pick("mano", 3),
  };
}

/** The saved one if it is still valid (the catalogue may change), otherwise the student's default. */
export function resolverApariencia(guardada: unknown, studentId: string): Apariencia {
  const parsed = aparienciaSchema.safeParse(guardada);
  if (parsed.success) return parsed.data;
  const defecto = aparienciaDesde(studentId);
  if (!guardada || typeof guardada !== "object") return defecto;
  // What no longer holds goes, field by field (#242): an item that is no longer in the catalogue is
  // just taken off (the student keeps everything else), and a colour that no longer exists goes
  // back to the student's default one.
  const g = guardada as Record<string, unknown>;
  const color = COLOR_IDS.includes(g.color as ColorId) ? (g.color as ColorId) : defecto.color;
  const ranura = (r: Ranura) => (typeof g[r] === "string" && OBJETOS[r].some((o) => o.id === g[r]) ? (g[r] as string) : null);
  return { color, sombrero: ranura("sombrero"), cuello: ranura("cuello"), zapatos: ranura("zapatos"), mano: ranura("mano") };
}

/** «Kodee verde con gorra de béisbol, pajarita y botas de agua», for screen readers when it is not decorative. */
export function describirApariencia(a: Apariencia): string {
  const cosas = RANURAS.map((r) => objetoDe(r, a[r])?.nombre).filter((n): n is string => Boolean(n));
  const base = `Kodee ${colorDe(a.color).nombre}`;
  if (cosas.length === 0) return base;
  const lista = cosas.length === 1 ? cosas[0] : `${cosas.slice(0, -1).join(", ")} y ${cosas.at(-1)}`;
  return `${base} con ${lista}`;
}
