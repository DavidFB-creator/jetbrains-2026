import { describe, expect, it } from "vitest";
import { renderReport, summarize, summarizeHard, type EvalRow } from "./eval-report";

const categories = ["range_includes_end", "off_by_one"] as const;
const clear = (expected: string, predicted: string | null, confidence: number | null): EvalRow => ({
  exerciseId: "x",
  set: "claro",
  accepted: [expected],
  predicted,
  confidence,
});
const rows: EvalRow[] = [
  clear("range_includes_end", "range_includes_end", 0.9),
  clear("range_includes_end", "off_by_one", 0.5),
  clear("off_by_one", "other", 0.3),
  clear("off_by_one", null, null),
  {
    exerciseId: "suma",
    set: "dificil",
    accepted: ["range_includes_end", "off_by_one"],
    predicted: "off_by_one",
    confidence: 0.8,
    note: "range(1, 10)",
  },
  { exerciseId: "vacio", set: "dificil", accepted: ["other"], predicted: "other", confidence: 0.9, note: "vacío" },
  { exerciseId: "errata", set: "dificil", accepted: ["other"], predicted: "off_by_one", confidence: 0.4, note: "NameError" },
  { exerciseId: "texto", set: "dificil", accepted: ["other"], predicted: "range_includes_end", confidence: 0.9, note: "a | b" },
];

describe("summarize (casos claros)", () => {
  it("cuenta aciertos sin las llamadas fallidas ni los casos difíciles", () => {
    const s = summarize(rows, categories);
    expect(s).toMatchObject({ answered: 3, failed: 1, hits: 1 });
    expect(s.perCategory[0]).toMatchObject({ category: "range_includes_end", total: 2, hits: 1, meanConfidence: 0.7 });
  });

  it("la matriz de confusión tiene una columna para other", () => {
    const s = summarize(rows, categories);
    expect(s.columns).toEqual(["range_includes_end", "off_by_one", "other"]);
    expect(s.matrix).toEqual([
      [1, 1, 0],
      [0, 0, 1],
    ]);
  });
});

describe("summarizeHard", () => {
  it("en los ambiguos vale cualquiera de los dos errores", () => {
    expect(summarizeHard(rows)[0]).toMatchObject({ total: 1, hits: 1 });
  });

  it("en los other cuenta cuántos dice other y cuántos se quedan fuera de los grupos (other o confianza < 0,6)", () => {
    expect(summarizeHard(rows)[1]).toMatchObject({ total: 3, hits: 1, saysOther: 1, staysOut: 2 });
  });
});

describe("renderReport", () => {
  const md = renderReport(rows, categories, { model: "m", date: "2026-11-28", totalClear: 34, totalHard: 12, limited: true });

  it("separa casos claros y difíciles", () => {
    expect(md).toContain("## Casos claros · acierto 33 % (1/3)");
    expect(md).toContain("| `range_includes_end` | 50 % (1/2) | 0.70 |");
    expect(md).toContain("| `off_by_one` | 0 | **0** | 1 |");
    expect(md).toContain("## Casos difíciles · prudencia");
    expect(md).toContain("| No son ningún error típico (lo esperado: `other`) | 33 % (1/3) | 1/3 | 2/3 | 0.73 |");
    expect(md).toContain("| `suma` | `range_includes_end` o `off_by_one` | ✔ `off_by_one` | 0.80 | range(1, 10) |");
    expect(md).toContain("| `texto` | `other` | ✘ `range_includes_end` | 0.90 | a \\| b |");
    expect(md).toContain("Llamadas fallidas (no cuentan): 1");
    expect(md).toContain("muestra parcial");
  });

  it("genera siempre la sección «Cómo leer este resultado» con los datos de esta ejecución", () => {
    expect(md).toContain("## Cómo leer este resultado");
    expect(md).toContain("lo hizo en 2 de 3 (dice `other` en 1)");
    expect(md).toContain("Son pocos casos (3 claros y 4 difíciles)");
    // The ambiguous case has 0.80 of confidence: under 0.9, no warning about overconfidence.
    expect(md).not.toContain("no baja la confianza");
  });
});
