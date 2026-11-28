import { describe, expect, it } from "vitest";
import {
  latencyStats,
  percentile,
  recommendEffort,
  renderEffortReport,
  renderReport,
  summarize,
  summarizeEffort,
  summarizeHard,
  type EffortRun,
  type EffortSummary,
  type EvalRow,
} from "./eval-report";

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

describe("renderReport con --esfuerzo", () => {
  it("sin --esfuerzo la cabecera no cambia; con él, dice cuál se usó", () => {
    const meta = { model: "m", date: "2026-11-28", totalClear: 34, totalHard: 12, limited: false };
    expect(renderReport(rows, categories, meta)).not.toContain("Esfuerzo de razonamiento");
    expect(renderReport(rows, categories, { ...meta, effort: "medium" })).toContain("- Esfuerzo de razonamiento: `medium` (con `--esfuerzo`)");
  });
});

describe("percentile y latencyStats", () => {
  it("percentil por rango más cercano, sin importar el orden", () => {
    const values = [10, 1, 9, 2, 8, 3, 7, 4, 6, 5];
    expect(percentile(values, 50)).toBe(5);
    expect(percentile(values, 95)).toBe(10);
    expect(percentile(values, 0)).toBe(1);
    expect(percentile([42], 95)).toBe(42);
    expect(percentile([], 50)).toBeNull();
  });

  it("cuenta las llamadas de más de 8 s (las fallidas también) e ignora las que no se midieron", () => {
    const timed = (ms: number | undefined, predicted: string | null = "off_by_one"): EvalRow => ({ ...clear("off_by_one", predicted, 0.9), ms });
    const stats = latencyStats([timed(1_000), timed(2_000), timed(8_000), timed(9_500, null), timed(undefined)]);
    expect(stats).toEqual({ calls: 4, p50: 2_000, p95: 9_500, totalMs: 20_500, overLimit: 1 });
  });
});

describe("comparar esfuerzos", () => {
  // 4 clear + 1 ambiguous + 2 «other» cases; `hits` of them right.
  function run(effort: string, opts: { hits: number; ms: number; ambiguousConfidence?: number; tokens?: number }): EffortRun {
    const cases: EvalRow[] = [
      clear("range_includes_end", "range_includes_end", 0.9),
      clear("range_includes_end", "range_includes_end", 0.9),
      clear("off_by_one", "off_by_one", 0.8),
      clear("off_by_one", "off_by_one", 0.8),
      { exerciseId: "amb", set: "dificil", accepted: ["range_includes_end", "off_by_one"], predicted: "off_by_one", confidence: opts.ambiguousConfidence ?? 0.95 },
      { exerciseId: "o1", set: "dificil", accepted: ["other"], predicted: "other", confidence: 0.5 },
      { exerciseId: "o2", set: "dificil", accepted: ["other"], predicted: "other", confidence: 0.5 },
    ];
    // Spoils the first (7 - hits) cases: a wrong category that is still a valid id.
    const rows = cases.map((r, i) => ({
      ...r,
      predicted: i < cases.length - opts.hits ? "indentation_scope" : r.predicted,
      ms: opts.ms + i,
      outputTokens: opts.tokens,
      reasoningTokens: opts.tokens === undefined ? undefined : opts.tokens / 2,
    }));
    return { effort, rows, wallMs: opts.ms * 2 };
  }
  const cats = ["range_includes_end", "off_by_one", "indentation_scope"] as const;
  const summary = (r: EffortRun) => summarizeEffort(r, cats);

  it("summarizeEffort junta claros, ambiguos, other, latencia y tokens", () => {
    const s = summary(run("low", { hits: 7, ms: 1_000, tokens: 100 }));
    expect(s).toMatchObject({ effort: "low", hits: 7, cases: 7, failed: 0, outputTokens: 100, reasoningTokens: 50 });
    expect(s.clear).toEqual({ hits: 4, total: 4 });
    expect(s.ambiguous).toMatchObject({ hits: 1, total: 1, meanConfidence: 0.95 });
    expect(s.other).toMatchObject({ hits: 2, total: 2 });
    expect(s.latency).toMatchObject({ p50: 1_003, overLimit: 0 });
  });

  it("se queda en low si medium solo acierta uno más (ruido)", () => {
    const rec = recommendEffort([summary(run("low", { hits: 5, ms: 1_500 })), summary(run("medium", { hits: 6, ms: 3_000 }))], "low");
    expect(rec).toMatchObject({ effort: "low", change: false });
    expect(rec.reasons[0]).toContain("no mejora lo bastante");
  });

  it("propone medium si acierta 2 más y cabe en los 8 s", () => {
    const rec = recommendEffort([summary(run("low", { hits: 5, ms: 1_500 })), summary(run("medium", { hits: 7, ms: 3_000 }))], "low");
    expect(rec).toMatchObject({ effort: "medium", change: true });
    expect(rec.reasons[0]).toContain("Cabe en los 8 s y mejora");
  });

  it("no propone medium si algún caso pasa de 8 s, aunque acierte más", () => {
    const rec = recommendEffort([summary(run("low", { hits: 5, ms: 1_500 })), summary(run("medium", { hits: 7, ms: 7_995 }))], "low");
    expect(rec).toMatchObject({ effort: "low", change: false });
    expect(rec.reasons[0]).toContain("**No cabe**: 1 diagnóstico se perdería en la app");
  });

  it("los 8 s se comparan con el esfuerzo actual: si low ya pierde uno, medium con uno también cabe", () => {
    const slow = (s: EffortSummary, overLimit: number): EffortSummary => ({ ...s, latency: { ...s.latency, overLimit, p95: 7_000 } });
    const low = slow(summary(run("low", { hits: 5, ms: 1_500 })), 1);
    expect(recommendEffort([low, slow(summary(run("medium", { hits: 7, ms: 3_000 })), 1)], "low")).toMatchObject({ effort: "medium", change: true });
    const rec = recommendEffort([low, slow(summary(run("medium", { hits: 7, ms: 3_000 })), 2)], "low");
    expect(rec).toMatchObject({ effort: "low", change: false });
    expect(rec.reasons[0]).toContain("2 diagnósticos se perderían en la app por pasar de 8 s (con `low`: 1)");
  });

  it("también propone si acierta lo mismo pero baja la sobreconfianza en los ambiguos", () => {
    const low = summary(run("low", { hits: 7, ms: 1_500, ambiguousConfidence: 0.95 }));
    const medium = summary(run("medium", { hits: 7, ms: 3_000, ambiguousConfidence: 0.8 }));
    expect(recommendEffort([low, medium], "low")).toMatchObject({ effort: "medium", change: true });
  });

  it("renderEffortReport: tabla por esfuerzo, casos que no coinciden, recomendación y los esfuerzos no admitidos", () => {
    const md = renderEffortReport([run("low", { hits: 6, ms: 1_500, tokens: 90 }), run("medium", { hits: 7, ms: 3_000, tokens: 300 })], cats, {
      model: "gpt-5.6-luna",
      date: "2026-11-28",
      current: "low",
      concurrency: 4,
      timeoutMs: 30_000,
      limited: false,
      skipped: [{ effort: "minimal", reason: "porque el modelo no lo admite." }],
    });
    expect(md).toContain("| | `low` | `medium` |");
    expect(md).toContain("| Casos claros: acierto | 75 % (3/4) | 100 % (4/4) |");
    expect(md).toContain("| **Aciertos en total** | **6/7** | **7/7** |");
    expect(md).toContain("| Latencia p50 | 1503 ms | 3003 ms |");
    expect(md).toContain("| Casos de más de 8 s | 0/7 | 0/7 |");
    expect(md).toContain("| Tokens de salida por diagnóstico (media) | 90 | 300 |");
    expect(md).toContain("- `minimal`: no se ha medido, porque el modelo no lo admite.");
    // Only the first case differs between the two runs.
    expect(md).toContain("| `x` | `range_includes_end` | ✘ `indentation_scope` 0.90 | ✔ `range_includes_end` 0.90 |");
    expect(md).toContain("**Nos quedamos en `low`.**");
    // medium: p50 3003 vs 1503 ms and 300 vs 90 tokens.
    expect(md).toContain("Tarda un 100 % más (p50) y gasta 3.3 veces los tokens de salida.");
    // Ambiguous confidence 0.95 in both: more effort doesn't fix overconfidence.
    expect(md).toContain("subir el esfuerzo no corrige la sobreconfianza");
    expect(md).not.toContain("Llamadas fallidas");
  });
});
