import type { ReactNode } from "react";

// Code inside a sentence (#311): the bits between backticks, `así`, in the code font with a very
// soft background, like `code` on GitHub. Only that: nothing in the text becomes HTML (React
// escapes every bit), and a lone backtick stays as it is.

export type Trozo = { codigo: boolean; texto: string };

/** «Usa `print` aquí» → texto «Usa », código «print», texto « aquí». An unclosed ` stays as text. */
export function trozos(texto: string): Trozo[] {
  const out: Trozo[] = [];
  let resto = texto;
  while (resto) {
    const a = resto.indexOf("`");
    const b = a < 0 ? -1 : resto.indexOf("`", a + 1);
    // No pair left, or an empty pair (``): the rest as text.
    if (a < 0 || b < 0) {
      out.push({ codigo: false, texto: resto });
      break;
    }
    if (b === a + 1) {
      out.push({ codigo: false, texto: resto.slice(0, b + 1) });
      resto = resto.slice(b + 1);
      continue;
    }
    if (a > 0) out.push({ codigo: false, texto: resto.slice(0, a) });
    out.push({ codigo: true, texto: resto.slice(a + 1, b) });
    resto = resto.slice(b + 1);
  }
  // Neighbouring text bits together (after an empty pair).
  return out.reduce<Trozo[]>((acc, t) => {
    const prev = acc.at(-1);
    if (prev && !prev.codigo && !t.codigo) prev.texto += t.texto;
    else acc.push({ ...t });
    return acc;
  }, []);
}

/** The text without the backticks: for what is not drawn (aria-live, titles, the clipboard). */
export function sinCodigo(texto: string): string {
  return trozos(texto)
    .map((t) => t.texto)
    .join("");
}

/**
 * The inline code: the code font a little smaller (monospace looks bigger), no vertical padding
 * and `leading-none` inside the line, so the line height and the baseline do not change. With
 * `box-decoration-clone` a bit of code split between two lines keeps its background on both.
 */
export const CODIGO_EN_LINEA =
  "rounded-[0.3em] bg-zinc-900/[0.06] px-[0.3em] font-(family-name:--font-codigo) text-[0.9em] [font-variant-ligatures:none] box-decoration-clone";

/** The text with its `code` bits as <code>. Inline: it goes inside a <p>, a <span>, a <li>… */
export function TextoConCodigo({ children }: { children: string }): ReactNode {
  return trozos(children).map((t, i) =>
    t.codigo ? (
      <code key={i} className={CODIGO_EN_LINEA}>
        {t.texto}
      </code>
    ) : (
      t.texto
    ),
  );
}
