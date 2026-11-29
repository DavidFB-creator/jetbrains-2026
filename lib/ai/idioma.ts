// The language the AI writes in (#277): the Tutor answers the student in theirs, and the
// Diagnosticador writes its sentence for the teacher in the teacher's. Castellano by default, so
// nothing changes until #272 passes the language of the cookie (getIdioma() of #265). The rules do
// not depend on the language: never the solution, only questions and graduated hints.

export const IDIOMAS = ["ca", "es", "en"] as const;
export type Idioma = (typeof IDIOMAS)[number];
export const IDIOMA_POR_DEFECTO: Idioma = "es";

export const esIdioma = (value: unknown): value is Idioma => (IDIOMAS as readonly unknown[]).includes(value);

/** The language and its norm, as the prompts name it (the prompts themselves stay in Spanish). */
export const NOMBRE_IDIOMA: Record<Idioma, string> = {
  es: "castellano",
  ca: "catalán estándar (normativa del IEC; términos de informática del TERMCAT: «programa», «bucle», «sagnat», «variable», «error»)",
  en: "inglés británico (Oxford: «colour», «behaviour»)",
};
