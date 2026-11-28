// «Mi alumnito» (#221): the fitting room. What is saved and what the student is trying on.
// Nothing changes until «Guardar»; «Cancelar» (or closing) goes back to what was saved.
import type { Apariencia } from "@/lib/alumnitos/apariencia";
import { RANURAS, type Ranura } from "@/lib/alumnitos/catalogo";

export type Probador = { guardada: Apariencia; borrador: Apariencia };

export type AccionProbador =
  | { type: "color"; valor: Apariencia["color"] }
  | { type: "ojos"; valor: Apariencia["ojos"] }
  | { type: "antena"; valor: Apariencia["antena"] }
  /** `id: null` is «Ninguno»: takes the item off. */
  | { type: "objeto"; ranura: Ranura; id: string | null }
  | { type: "cancelar" }
  /** The server saved it: it is the new saved one. */
  | { type: "guardada"; apariencia: Apariencia };

export const probadorInicial = (apariencia: Apariencia): Probador => ({ guardada: apariencia, borrador: apariencia });

export function probador(p: Probador, accion: AccionProbador): Probador {
  switch (accion.type) {
    case "color":
    case "ojos":
    case "antena":
      return { ...p, borrador: { ...p.borrador, [accion.type]: accion.valor } };
    case "objeto":
      return { ...p, borrador: { ...p.borrador, [accion.ranura]: accion.id } };
    case "cancelar":
      return { ...p, borrador: p.guardada };
    case "guardada":
      return probadorInicial(accion.apariencia);
  }
}

const RASGOS = ["color", "ojos", "antena", ...RANURAS] as const;

/** Something to save. */
export const hayCambios = (p: Probador) => RASGOS.some((k) => p.borrador[k] !== p.guardada[k]);
