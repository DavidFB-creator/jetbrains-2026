"use client";

// The language on the client (#265). The root layout reads the cookie and passes the language and
// its dictionary (only that one) to <ProveedorIdioma>; Client Components get t() with useT().
import { createContext, useContext, useLayoutEffect, useMemo, type ReactNode } from "react";
import { ca } from "./ca";
import { COOKIE_IDIOMA, COOKIE_IDIOMA_MAX_AGE, IDIOMA_POR_DEFECTO, LANG_HTML, type Idioma } from "./idiomas";
import { crearT } from "./traducir";
import type { Diccionario, T } from "./tipos";

type Contexto = { idioma: Idioma; t: T };

// Outside the provider (a test that renders one component): the default language.
const Ctx = createContext<Contexto>({ idioma: IDIOMA_POR_DEFECTO, t: crearT(ca) });

export function ProveedorIdioma({ idioma, diccionario, children }: { idioma: Idioma; diccionario: Diccionario; children: ReactNode }) {
  const valor = useMemo(() => ({ idioma, t: crearT(diccionario) }), [idioma, diccionario]);
  // <html lang> follows the language: the static shell says Catalan, and this fixes it before paint.
  useLayoutEffect(() => {
    document.documentElement.lang = LANG_HTML[idioma];
  }, [idioma]);
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

/** The current language and t() for it. */
export const useIdioma = () => useContext(Ctx);

/** t() in the current language. */
export const useT = () => useContext(Ctx).t;

/** Saves the chosen language in the `idioma` cookie (a year, the whole site); then refresh the page. */
export function guardarIdioma(idioma: Idioma) {
  document.cookie = `${COOKIE_IDIOMA}=${idioma}; path=/; max-age=${COOKIE_IDIOMA_MAX_AGE}; samesite=lax`;
}
