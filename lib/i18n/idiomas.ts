// The app's languages (#265): Catalan, Spanish and English, with Catalan by default. The chosen one
// lives in the `idioma` cookie; without it the app is in Catalan, whatever the browser says.
// No imports: the proxy, the server and the client all use this file.

export const IDIOMAS = ["ca", "es", "en"] as const;
export type Idioma = (typeof IDIOMAS)[number];

export const IDIOMA_POR_DEFECTO: Idioma = "ca";

/** The cookie that keeps the chosen language (one year, the whole site). */
export const COOKIE_IDIOMA = "idioma";
export const COOKIE_IDIOMA_MAX_AGE = 60 * 60 * 24 * 365;

export const esIdioma = (valor: unknown): valor is Idioma => typeof valor === "string" && (IDIOMAS as readonly string[]).includes(valor);

/** The language of a `Cookie` header (for the proxy and plain `Request`s): the default without one. */
export function idiomaDeCookies(cabecera: string | null | undefined): Idioma {
  const valor = cabecera?.match(new RegExp(`(?:^|;\\s*)${COOKIE_IDIOMA}=([^;]*)`))?.[1];
  return esIdioma(valor) ? valor : IDIOMA_POR_DEFECTO;
}

/** For `<html lang>`: British English, the one taught in Spanish schools. */
export const LANG_HTML: Record<Idioma, string> = { ca: "ca", es: "es", en: "en-GB" };

/** Each language's name in that language, for the selector (the same in every dictionary). */
export const NOMBRE_IDIOMA: Record<Idioma, string> = { ca: "Català", es: "Castellano", en: "English" };

/** For dates and numbers (Intl): «dissabte, 29 de novembre», «sábado, 29 de noviembre», «Saturday 29 November». */
export const LOCALE: Record<Idioma, string> = { ca: "ca-ES", es: "es-ES", en: "en-GB" };
