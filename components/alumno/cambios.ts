import type { T } from "@/lib/i18n/tipos";
// What the student changed in the code, line by line, like the change markers
// of an IDE's version control: new lines, changed lines and where lines were
// deleted. Pure, so it can be tested and used both in the editor and in its tab.

export type Marca = "nueva" | "cambiada" | "borrada";

export type Cambios = {
  /** Line number (1-based, in the current code) → its marker. */
  marcas: Map<number, Marca>;
  /** Lines added or changed, plus lines deleted. */
  total: number;
};

/**
 * Compares the current code with the original. Lines are matched with the
 * longest common subsequence, so inserting a line does not mark all the ones
 * below it. A deleted line followed by an added one counts as one changed line.
 * Trailing spaces and the empty last line do not count.
 */
export function compararCodigo(original: string, actual: string): Cambios {
  const lines = (text: string) => {
    const result = text.split("\n").map((line) => line.trimEnd());
    while (result.length > 0 && result.at(-1) === "") result.pop();
    return result;
  };
  const a = lines(original);
  const b = lines(actual);

  // LCS table, from the end: lcs[i][j] = common lines of a[i..] and b[j..].
  const lcs = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }

  const marcas = new Map<number, Marca>();
  let total = 0;
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    // A run of deleted and added lines between two common ones.
    let deleted = 0;
    const added: number[] = [];
    while (i < a.length || j < b.length) {
      if (i < a.length && j < b.length && a[i] === b[j]) break;
      if (j < b.length && (i >= a.length || lcs[i][j + 1] >= lcs[i + 1][j])) {
        added.push(j + 1);
        j++;
      } else {
        deleted++;
        i++;
      }
    }
    added.forEach((line, index) => marcas.set(line, index < deleted ? "cambiada" : "nueva"));
    total += Math.max(added.length, deleted);
    if (deleted > added.length) {
      // Lines gone with nothing in their place: mark where they were.
      const where = Math.min(j + 1, Math.max(b.length, 1));
      if (!marcas.has(where)) marcas.set(where, "borrada");
    }
  }
  return { marcas, total };
}

/** «1 línea cambiada», «3 líneas cambiadas», in `t`'s language (#272); null without changes. */
export function resumenCambios(total: number, t: T): string | null {
  if (total === 0) return null;
  return total === 1 ? t("alumno.fix.unaLinea") : t("alumno.fix.lineas", { n: total });
}
