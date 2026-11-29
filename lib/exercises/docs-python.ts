// Links to the official Python documentation for what an exercise's code uses (range, for, if…),
// so the student can look it up at the source. Taken from the code itself: it only names what is
// already on screen, never the bug the exercise is about.

import type { Idioma } from "@/lib/i18n/idiomas";

export type DocPython = { etiqueta: string; url: string };

/** What to look for in the code, the label (code, the same in every language) and the page. */
const TEMAS: { hay: RegExp; etiqueta: string; ruta: string }[] = [
  { hay: /\bfor\b[^\n]*\bin\b/, etiqueta: "for", ruta: "tutorial/controlflow.html#for-statements" },
  { hay: /\brange\(/, etiqueta: "range()", ruta: "library/stdtypes.html#range" },
  { hay: /\bwhile\b/, etiqueta: "while", ruta: "reference/compound_stmts.html#the-while-statement" },
  { hay: /\bif\b/, etiqueta: "if", ruta: "tutorial/controlflow.html#if-statements" },
  { hay: /==|!=|<=|>=/, etiqueta: "==", ruta: "library/stdtypes.html#comparisons" },
  { hay: /\bprint\(/, etiqueta: "print()", ruta: "library/functions.html#print" },
];

/**
 * docs.python.org has an official Spanish translation; there is none in Catalan, so Catalan gets
 * the Spanish one, and English the original.
 */
const BASE: Record<Idioma, string> = {
  ca: "https://docs.python.org/es/3/",
  es: "https://docs.python.org/es/3/",
  en: "https://docs.python.org/3/",
};

export function docsPython(codigo: string, idioma: Idioma): DocPython[] {
  return TEMAS.filter((tema) => tema.hay.test(codigo)).map((tema) => ({ etiqueta: tema.etiqueta, url: BASE[idioma] + tema.ruta }));
}
