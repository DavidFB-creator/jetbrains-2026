/** Metrics and Markdown report of the Diagnosticador evaluation (pure: no AI, no I/O). */

export type EvalRow = {
  exerciseId: string;
  expected: string;
  /** `null` when the call to the model failed. */
  predicted: string | null;
  confidence: number | null;
};

export type EvalMeta = { model: string; date: string; total: number; limited: boolean };

const pct = (num: number, den: number) => (den === 0 ? "—" : `${Math.round((100 * num) / den)} %`);

export function summarize(rows: EvalRow[], categories: readonly string[]) {
  const answered = rows.filter((r) => r.predicted !== null);
  const hits = answered.filter((r) => r.predicted === r.expected).length;
  const columns = [...categories, "other"];
  const perCategory = categories.map((category) => {
    const own = answered.filter((r) => r.expected === category);
    const ok = own.filter((r) => r.predicted === category).length;
    const confidences = own.map((r) => r.confidence ?? 0);
    const meanConfidence = confidences.length ? confidences.reduce((a, b) => a + b, 0) / confidences.length : null;
    return { category, total: own.length, hits: ok, meanConfidence };
  });
  // matrix[expected][predicted]
  const matrix = categories.map((expected) =>
    columns.map((predicted) => answered.filter((r) => r.expected === expected && r.predicted === predicted).length),
  );
  return { answered: answered.length, failed: rows.length - answered.length, hits, columns, perCategory, matrix };
}

export function renderReport(rows: EvalRow[], categories: readonly string[], meta: EvalMeta): string {
  const s = summarize(rows, categories);
  const lines = [
    "# Evaluación del Diagnosticador",
    "",
    `- Fecha: ${meta.date}`,
    `- Modelo: \`${meta.model}\``,
    `- Intentos evaluados: ${s.answered} de ${meta.total} en \`lib/seed/attempts.json\`` +
      (meta.limited ? " (con `--limit`: muestra parcial)" : ""),
    s.failed > 0 ? `- Llamadas fallidas (no cuentan): ${s.failed}` : null,
    "",
    `## Acierto global: ${pct(s.hits, s.answered)} (${s.hits}/${s.answered})`,
    "",
    "Cada intento se diagnostica por separado: el ejercicio, la respuesta, su salida real (python3) y, si lo hay, " +
      "el mensaje del alumno al Tutor. Sin diagnósticos anteriores, así que mide un primer diagnóstico sin memoria.",
    "",
    "## Acierto por error típico",
    "",
    "| Error típico | Acierto | Confianza media |",
    "|---|---|---|",
    ...s.perCategory.map(
      (c) =>
        `| \`${c.category}\` | ${pct(c.hits, c.total)} (${c.hits}/${c.total}) | ${
          c.meanConfidence === null ? "—" : c.meanConfidence.toFixed(2)
        } |`,
    ),
    "",
    "## Matriz de confusión",
    "",
    "Filas: error esperado. Columnas: lo que dijo el Diagnosticador.",
    "",
    `| esperado ↓ / diagnosticado → | ${s.columns.map((c) => `\`${c}\``).join(" | ")} |`,
    `|---|${s.columns.map(() => "---").join("|")}|`,
    ...categories.map((expected, i) => `| \`${expected}\` | ${s.matrix[i].map((n, j) => (expected === s.columns[j] ? `**${n}**` : String(n))).join(" | ")} |`),
    "",
  ];
  return lines.filter((l) => l !== null).join("\n");
}
