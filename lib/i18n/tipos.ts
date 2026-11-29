// The keys come from the Catalan dictionary (ca.ts): the other two must have the same shape, with
// any text in each place.
import type { ca } from "./ca";

/** The same shape as `T`, with any string where `T` has a text. */
export type Forma<T> = { readonly [K in keyof T]: T[K] extends string ? string : Forma<T[K]> };

export type Diccionario = Forma<typeof ca>;

/** «portada.alumno.seguir»: the dotted path of every text. */
type Hojas<T, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Hojas<T[K], `${P}${K}.`>;
}[keyof T & string];

export type Clave = Hojas<typeof ca>;

/** Values for the `{nombre}` placeholders of a text. */
export type Variables = Record<string, string | number>;

export type T = (clave: Clave, variables?: Variables) => string;
