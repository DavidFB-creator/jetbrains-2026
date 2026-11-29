// t() (#265): a key and, maybe, values for its {placeholders}. Server, client and proxy use it.
import { ca } from "./ca";
import { en } from "./en";
import { es } from "./es";
import type { Idioma } from "./idiomas";
import type { Clave, Diccionario, T, Variables } from "./tipos";

export const DICCIONARIOS: Record<Idioma, Diccionario> = { ca, es, en };

/**
 * A plural (#307): `{n|# intent|# intents}` is the first form when `n` is 1 and the second
 * otherwise, with `#` replaced by the number. Each language writes its own forms.
 */
const PLURAL = /\{(\w+)\|([^|{}]*)\|([^|{}]*)\}/g;

/**
 * The text of `clave` in `diccionario`, with `{nombre}` replaced by `variables.nombre`, and
 * `{n|uno|varios}` by the form for that number.
 */
export function traducir(diccionario: Diccionario, clave: Clave, variables?: Variables): string {
  const texto = clave.split(".").reduce<unknown>((nodo, parte) => (nodo as Record<string, unknown> | undefined)?.[parte], diccionario);
  // Never happens with complete dictionaries (claves.test.ts): the key itself shows what is missing.
  if (typeof texto !== "string") return clave;
  if (!variables) return texto;
  return texto
    .replace(PLURAL, (marca, nombre: string, uno: string, varios: string) =>
      nombre in variables ? (Number(variables[nombre]) === 1 ? uno : varios).replaceAll("#", String(variables[nombre])) : marca,
    )
    .replace(/\{(\w+)\}/g, (marca, nombre: string) => (nombre in variables ? String(variables[nombre]) : marca));
}

/** t() for a dictionary. */
export const crearT =
  (diccionario: Diccionario): T =>
  (clave, variables) =>
    traducir(diccionario, clave, variables);

/** t() for a language. */
export const tDe = (idioma: Idioma): T => crearT(DICCIONARIOS[idioma]);
