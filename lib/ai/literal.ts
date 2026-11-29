// How code and program outputs go into the AI's prompts (#269): between their own tags, literal,
// so a blank line at the start or the end of an output is still there and cannot be mistaken for
// the gap under a Markdown heading. The `lineas` attribute says how many lines there are, blank
// ones included («\nguau\n» is 2 lines: an empty one and «guau»).

/** The rule the prompts give the model, so it reads the tags as literal text. */
export const REGLA_LITERAL =
  "Los códigos y las salidas van entre etiquetas como <salida_esperada lineas=\"3\">…</salida_esperada>: lo que hay entre la etiqueta de apertura y la de cierre es literal, línea a línea, también las líneas vacías del principio y del final, y lineas dice cuántas líneas tiene. Una salida que empieza por una línea vacía es distinta de la misma salida sin ella.";

/** The rule for outputs (`salida`): one numbered line each, between « and ». */
export const REGLA_SALIDAS =
  "Las salidas (la esperada, la del alumno y su predicción) van además con cada línea entre « y », sin los espacios del final, que al comprobar no cuentan: «» es una línea vacía.";

/**
 * An output between its tags, each line between « and » (#269): «» is an empty line, so a blank
 * first line cannot go unnoticed. Lines without their trailing spaces, as «Comprobar» compares
 * them (lib/exercises/compare.ts): showing them, «0» against «0 » made the model believe the
 * student had skipped the turn of 0. Not numbered: the outputs of this class are full of numbers,
 * and «2: «1 guau»» made it mix the line with the value of i.
 */
export function salida(etiqueta: string, text: string, max = Infinity): string {
  const normal = text.replace(/\r\n?/g, "\n");
  const cut = normal.length > max;
  const body = cut ? normal.slice(0, max) : normal;
  const n = contarLineas(body);
  const attrs = `lineas="${n}"${cut ? ' recortado="sí"' : ""}`;
  if (n === 0) return `<${etiqueta} ${attrs}></${etiqueta}>`;
  const lines = body.replace(/\n$/, "").split("\n").map((line) => `«${line.trimEnd()}»`);
  return `<${etiqueta} ${attrs}>\n${lines.join("\n")}\n</${etiqueta}>`;
}

/** How many lines `text` prints: the final «\n» does not open a new one. */
export function contarLineas(text: string): number {
  if (text === "") return 0;
  return text.replace(/\n$/, "").split("\n").length;
}

/**
 * `text` between `<etiqueta lineas="N">` and `</etiqueta>`, each tag on its own line. Windows line
 * ends become «\n». Over `max` characters it is cut, and the opening tag says so (`recortado="sí"`),
 * outside the text, so the note is never taken for part of the output.
 */
export function literal(etiqueta: string, text: string, max = Infinity): string {
  const normal = text.replace(/\r\n?/g, "\n");
  const cut = normal.length > max;
  const body = cut ? normal.slice(0, max) : normal;
  const attrs = `lineas="${contarLineas(body)}"${cut ? ' recortado="sí"' : ""}`;
  if (body === "") return `<${etiqueta} ${attrs}></${etiqueta}>`;
  return `<${etiqueta} ${attrs}>\n${body.endsWith("\n") ? body : `${body}\n`}</${etiqueta}>`;
}
