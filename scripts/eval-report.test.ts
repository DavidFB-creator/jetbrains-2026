import { describe, expect, it } from "vitest";
import { renderReport, summarize, type EvalRow } from "./eval-report";

const categories = ["range_includes_end", "off_by_one"] as const;
const rows: EvalRow[] = [
  { exerciseId: "a", expected: "range_includes_end", predicted: "range_includes_end", confidence: 0.9 },
  { exerciseId: "b", expected: "range_includes_end", predicted: "off_by_one", confidence: 0.5 },
  { exerciseId: "c", expected: "off_by_one", predicted: "other", confidence: 0.3 },
  { exerciseId: "d", expected: "off_by_one", predicted: null, confidence: null },
];

describe("summarize", () => {
  it("cuenta aciertos sin las llamadas fallidas", () => {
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

describe("renderReport", () => {
  it("incluye acierto global, por error y matriz", () => {
    const md = renderReport(rows, categories, { model: "m", date: "2026-11-28", total: 34, limited: true });
    expect(md).toContain("## Acierto global: 33 % (1/3)");
    expect(md).toContain("| `range_includes_end` | 50 % (1/2) | 0.70 |");
    expect(md).toContain("| `off_by_one` | 0 | **0** | 1 |");
    expect(md).toContain("Llamadas fallidas (no cuentan): 1");
    expect(md).toContain("muestra parcial");
  });
});
