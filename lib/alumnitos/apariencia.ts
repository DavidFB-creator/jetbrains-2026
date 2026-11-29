// What a student's Kodee looks like (#214): a body colour and, maybe, one item per slot.
// Only ids from the catalogue: no free text anywhere.
import { z } from "zod";
import { COLOR_IDS, COLOR_IDS_SECRETOS, COLORES, OBJETOS, OBJETOS_SECRETOS, RANURAS, colorDe, objetoDe, type ColorId, type Ranura } from "./catalogo";

export type Apariencia = {
  color: ColorId;
  sombrero: string | null;
  cuello: string | null;
  zapatos: string | null;
  mano: string | null;
};

const NO_ESTA = "No está en el catálogo de los alumnitos.";

/** What this student may wear: the catalogue, plus the secret costume only for María (#259). */
const coloresPara = (secreto: boolean): readonly ColorId[] => (secreto ? [...COLOR_IDS, ...COLOR_IDS_SECRETOS] : COLOR_IDS);
const objetosPara = (r: Ranura, secreto: boolean) => (secreto ? [...OBJETOS[r], ...OBJETOS_SECRETOS[r]] : OBJETOS[r]);

// A secret piece for someone who may not wear it gets the same answer as a piece that doesn't
// exist: no hint that there is anything else (#259).
const ranura = (r: Ranura, secreto: boolean) =>
  z
    .string({ error: NO_ESTA })
    .refine((id) => objetosPara(r, secreto).some((o) => o.id === id), NO_ESTA)
    .nullable()
    .default(null);

const esquema = (secreto: boolean) =>
  z.strictObject(
    {
      color: z.enum(coloresPara(secreto) as [ColorId, ...ColorId[]], { error: "Ese color no está en el catálogo de los alumnitos." }),
      sombrero: ranura("sombrero", secreto),
      cuello: ranura("cuello", secreto),
      zapatos: ranura("zapatos", secreto),
      mano: ranura("mano", secreto),
    },
    {
      error: (issue) =>
        issue.code === "unrecognized_keys"
          ? "La apariencia solo lleva color, sombrero, cuello, zapatos y mano."
          : "La apariencia tiene que ser { color, sombrero, cuello, zapatos, mano }.",
    },
  );

/** A valid appearance: catalogue ids only, nothing else (an unknown key is an error too). */
export const aparienciaSchema = esquema(false);
const aparienciaSchemaSecreta = esquema(true);

/** The one for this student: with the secret costume only if they may see it (secreto.ts, #259). */
export const aparienciaSchemaPara = (secreto: boolean) => (secreto ? aparienciaSchemaSecreta : aparienciaSchema);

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

/**
 * The saved one if it is still valid (the catalogue may change), otherwise the student's default.
 * `secreto`: whether this student may wear the secret costume (#259); if not, it is taken off.
 */
export function resolverApariencia(guardada: unknown, studentId: string, secreto = false): Apariencia {
  const parsed = aparienciaSchemaPara(secreto).safeParse(guardada);
  if (parsed.success) return parsed.data;
  const defecto = aparienciaDesde(studentId);
  if (!guardada || typeof guardada !== "object") return defecto;
  // What no longer holds goes, field by field (#242): an item that is no longer in the catalogue is
  // just taken off (the student keeps everything else), and a colour that no longer exists goes
  // back to the student's default one.
  const g = guardada as Record<string, unknown>;
  const color = coloresPara(secreto).includes(g.color as ColorId) ? (g.color as ColorId) : defecto.color;
  const ranura = (r: Ranura) => (typeof g[r] === "string" && objetosPara(r, secreto).some((o) => o.id === g[r]) ? (g[r] as string) : null);
  return { color, sombrero: ranura("sombrero"), cuello: ranura("cuello"), zapatos: ranura("zapatos"), mano: ranura("mano") };
}

/** «Kodee verde con gorra de béisbol, pajarita y botas de montaña», for screen readers when it is not decorative. */
export function describirApariencia(a: Apariencia): string {
  const cosas = RANURAS.map((r) => objetoDe(r, a[r])?.nombre).filter((n): n is string => Boolean(n));
  const base = `Kodee ${colorDe(a.color).nombre}`;
  if (cosas.length === 0) return base;
  const lista = cosas.length === 1 ? cosas[0] : `${cosas.slice(0, -1).join(", ")} y ${cosas.at(-1)}`;
  return `${base} con ${lista}`;
}
