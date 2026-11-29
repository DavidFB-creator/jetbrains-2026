// The language on the server (#265): Server Components, Route Handlers and the AI.
import "server-only";
import { cookies } from "next/headers";
import { COOKIE_IDIOMA, IDIOMA_POR_DEFECTO, esIdioma, type Idioma } from "./idiomas";
import { tDe } from "./traducir";
import type { Clave, T, Variables } from "./tipos";

/** The language of this request: the `idioma` cookie, or Catalan without it. Dynamic: needs a request. */
export async function getIdioma(): Promise<Idioma> {
  const valor = (await cookies()).get(COOKIE_IDIOMA)?.value;
  return esIdioma(valor) ? valor : IDIOMA_POR_DEFECTO;
}

/**
 * The language for the content (exercises, retos, typical errors): the request's, or Spanish (the
 * content's own default) outside a request, for the scripts and the tests.
 */
export async function idiomaContenido(): Promise<Idioma> {
  try {
    return await getIdioma();
  } catch {
    return "es";
  }
}

/** t() in the language of this request. */
export async function getT(): Promise<T> {
  return tDe(await getIdioma());
}

/**
 * An API error in the language of the request's cookie: `{ error: "…" }` with `status`. The same
 * body as `jsonError` (lib/tutorias/peticion.ts), but from a key.
 */
export async function jsonErrorT(clave: Clave, status: number, opciones: { variables?: Variables; headers?: HeadersInit } = {}) {
  // Outside a request (route tests), in Spanish, like the content (#273).
  const t = tDe(await idiomaContenido());
  return Response.json({ error: t(clave, opciones.variables) }, { status, headers: opciones.headers });
}
