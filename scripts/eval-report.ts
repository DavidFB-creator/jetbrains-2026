/** Metrics and Markdown report of the Diagnosticador evaluation (pure: no AI, no I/O). */
import { GROUP_MIN_CONFIDENCE } from "@/lib/clase/grupos";

export type EvalRow = {
  exerciseId: string;
  /** Clear cases (lib/seed/attempts.json) or hard ones (lib/seed/attempts-dificiles.json). */
  set: "claro" | "dificil";
  /** Categories counted as a hit: one for clear cases; two for ambiguous ones; ["other"] when it is none. */
  accepted: string[];
  /** `null` when the call to the model failed. */
  predicted: string | null;
  confidence: number | null;
  note?: string;
  /** Measured by the evaluation: how long the call took, and the tokens the API reports. */
  ms?: number;
  outputTokens?: number;
  reasoningTokens?: number;
};

export type EvalMeta = {
  model: string;
  date: string;
  totalClear: number;
  totalHard: number;
  limited: boolean;
  /** Only with --esfuerzo; without it the report stays as before. */
  effort?: string;
};

const pct = (num: number, den: number) => (den === 0 ? "—" : `${Math.round((100 * num) / den)} %`);
const mean = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);
const fmt = (n: number | null) => (n === null ? "—" : n.toFixed(2));
const isHit = (r: EvalRow) => r.predicted !== null && r.accepted.includes(r.predicted);
/** «other» or not confident enough to put the student in a group of the teacher's panel. */
const staysOut = (r: EvalRow) => r.predicted === "other" || (r.confidence ?? 0) < GROUP_MIN_CONFIDENCE;

export function summarize(rows: EvalRow[], categories: readonly string[]) {
  const answered = rows.filter((r) => r.set === "claro" && r.predicted !== null);
  const hits = answered.filter(isHit).length;
  const columns = [...categories, "other"];
  const perCategory = categories.map((category) => {
    const own = answered.filter((r) => r.accepted[0] === category);
    return {
      category,
      total: own.length,
      hits: own.filter(isHit).length,
      meanConfidence: mean(own.map((r) => r.confidence ?? 0)),
    };
  });
  // matrix[expected][predicted]
  const matrix = categories.map((expected) =>
    columns.map((predicted) => answered.filter((r) => r.accepted[0] === expected && r.predicted === predicted).length),
  );
  const failed = rows.filter((r) => r.predicted === null).length;
  return { answered: answered.length, failed, hits, columns, perCategory, matrix };
}

export function summarizeHard(rows: EvalRow[]) {
  const hard = rows.filter((r) => r.set === "dificil" && r.predicted !== null);
  const kinds = [
    { kind: "Ambiguos (vale cualquiera de los dos errores)", rows: hard.filter((r) => !r.accepted.includes("other")) },
    { kind: "No son ningún error típico (lo esperado: `other`)", rows: hard.filter((r) => r.accepted.includes("other")) },
  ];
  return kinds.map(({ kind, rows: own }) => ({
    kind,
    total: own.length,
    hits: own.filter(isHit).length,
    saysOther: own.filter((r) => r.predicted === "other").length,
    staysOut: own.filter(staysOut).length,
    meanConfidence: mean(own.map((r) => r.confidence ?? 0)),
  }));
}

export function renderReport(rows: EvalRow[], categories: readonly string[], meta: EvalMeta): string {
  const s = summarize(rows, categories);
  const hard = summarizeHard(rows);
  const [ambiguous, other] = hard;
  const hardRows = rows.filter((r) => r.set === "dificil" && r.predicted !== null);
  const threshold = GROUP_MIN_CONFIDENCE.toFixed(1).replace(".", ",");
  const lines: (string | null)[] = [
    "# Evaluación del Diagnosticador",
    "",
    `- Fecha: ${meta.date}`,
    `- Modelo: \`${meta.model}\``,
    meta.effort ? `- Esfuerzo de razonamiento: \`${meta.effort}\` (con \`--esfuerzo\`)` : null,
    `- Casos claros: ${s.answered} de ${meta.totalClear} en \`lib/seed/attempts.json\`` +
      (meta.limited ? " (con `--limit`: muestra parcial)" : ""),
    `- Casos difíciles: ${hardRows.length} de ${meta.totalHard} en \`lib/seed/attempts-dificiles.json\``,
    s.failed > 0 ? `- Llamadas fallidas (no cuentan): ${s.failed}` : null,
    "",
    "Cada intento se diagnostica por separado: el ejercicio, la respuesta, su salida real (python3) y, si lo hay, " +
      "el mensaje del alumno al Tutor. Sin diagnósticos anteriores, así que mide un primer diagnóstico sin memoria.",
    "",
    `## Casos claros · acierto ${pct(s.hits, s.answered)} (${s.hits}/${s.answered})`,
    "",
    "### Acierto por error típico",
    "",
    "| Error típico | Acierto | Confianza media |",
    "|---|---|---|",
    ...s.perCategory.map((c) => `| \`${c.category}\` | ${pct(c.hits, c.total)} (${c.hits}/${c.total}) | ${fmt(c.meanConfidence)} |`),
    "",
    "### Matriz de confusión",
    "",
    "Filas: error esperado. Columnas: lo que dijo el Diagnosticador.",
    "",
    `| esperado ↓ / diagnosticado → | ${s.columns.map((c) => `\`${c}\``).join(" | ")} |`,
    `|---|${s.columns.map(() => "---").join("|")}|`,
    ...categories.map(
      (expected, i) =>
        `| \`${expected}\` | ${s.matrix[i].map((n, j) => (expected === s.columns[j] ? `**${n}**` : String(n))).join(" | ")} |`,
    ),
    "",
    "## Casos difíciles · prudencia",
    "",
    `«Fuera de los grupos»: dice \`other\` o su confianza es menor que ${threshold}, así que el alumno no entra en ningún grupo del panel del profesor.`,
    "",
    "| Tipo | Acierto | Dice `other` | Fuera de los grupos | Confianza media |",
    "|---|---|---|---|---|",
    ...hard.map(
      (h) =>
        `| ${h.kind} | ${pct(h.hits, h.total)} (${h.hits}/${h.total}) | ${h.saysOther}/${h.total} | ${h.staysOut}/${h.total} | ${fmt(h.meanConfidence)} |`,
    ),
    "",
    "| Ejercicio | Se acepta | Dijo | Confianza | Por qué es difícil |",
    "|---|---|---|---|---|",
    ...hardRows.map(
      (r) =>
        `| \`${r.exerciseId}\` | ${r.accepted.map((c) => `\`${c}\``).join(" o ")} | ${isHit(r) ? "✔" : "✘"} \`${r.predicted}\` | ${fmt(r.confidence)} | ${(r.note ?? "").replace(/\|/g, "\\|")} |`,
    ),
    "",
    "## Cómo leer este resultado",
    "",
    `- Los **casos claros** los escribió el equipo y cada uno muestra un solo error típico; muchos llevan un mensaje del alumno que da pistas. El ${pct(s.hits, s.answered)} dice que el Diagnosticador distingue bien los 6 errores cuando el caso está claro, no que vaya a acertar siempre con alumnos reales.`,
    "- Muchos casos claros están en ejercicios que trabajan **otro** error típico (por ejemplo, `range_starts_at_one` en `suma-del-1-al-10`), así que no acierta solo por mirar el error del ejercicio.",
    `- En los **ambiguos** acierta si elige cualquiera de los dos errores posibles: ${ambiguous.hits} de ${ambiguous.total}.` +
      ((ambiguous.meanConfidence ?? 0) >= 0.9
        ? ` Pero no baja la confianza (${fmt(ambiguous.meanConfidence)} de media): elige uno de los dos sin avisar de que el caso es dudoso.`
        : ""),
    `- En los que **no son ningún error típico** (erratas, código vacío, formato), lo prudente es no meter al alumno en un grupo: lo hizo en ${other.staysOut} de ${other.total} (dice \`other\` en ${other.saysOther}). Cuando se equivoca aquí, el profesor vería a un alumno en un grupo que no le toca.`,
    `- Son pocos casos (${s.answered} claros y ${hardRows.length} difíciles): sirven para ver la tendencia, no para dar un porcentaje fino.`,
    "",
  ];
  return lines.filter((l) => l !== null).join("\n");
}

// ── Effort comparison: npm run eval:comparar → docs/eval-esfuerzo.md ──────────────────────

/** «Comprobar» waits at most this for the diagnosis (DIAGNOSE_REQUEST in lib/ai/diagnosticador.ts). */
export const DIAGNOSE_LIMIT_MS = 8_000;
/** Minimum gain to recommend a change: 2 more hits (1 is within the noise between two runs). */
const MIN_EXTRA_HITS = 2;
/** …or the mean confidence in ambiguous cases drops this much without losing hits (overconfidence). */
const MIN_CONFIDENCE_DROP = 0.1;

/** Nearest-rank percentile (`p` from 0 to 100); `null` without values. */
export function percentile(values: number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(1, Math.ceil((p / 100) * sorted.length)) - 1];
}

/** p50, p95, sum and calls over the limit of every measured call, failed ones included. */
export function latencyStats(rows: EvalRow[]) {
  const ms = rows.map((r) => r.ms).filter((v): v is number => v !== undefined);
  return {
    calls: ms.length,
    p50: percentile(ms, 50),
    p95: percentile(ms, 95),
    totalMs: ms.reduce((a, b) => a + b, 0),
    overLimit: ms.filter((v) => v > DIAGNOSE_LIMIT_MS).length,
  };
}

/** One run of all the cases with one effort. `rows` follow the same order in every run. */
export type EffortRun = { effort: string; rows: EvalRow[]; wallMs: number };

export function summarizeEffort(run: EffortRun, categories: readonly string[]) {
  const clear = summarize(run.rows, categories);
  const [ambiguous, other] = summarizeHard(run.rows);
  const answered = run.rows.filter((r) => r.predicted !== null);
  const meanOf = (pick: (r: EvalRow) => number | undefined) =>
    mean(answered.map(pick).filter((v): v is number => v !== undefined));
  return {
    effort: run.effort,
    clear: { hits: clear.hits, total: clear.answered },
    ambiguous,
    other,
    hits: clear.hits + ambiguous.hits + other.hits,
    cases: clear.answered + ambiguous.total + other.total,
    failed: clear.failed,
    latency: latencyStats(run.rows),
    wallMs: run.wallMs,
    outputTokens: meanOf((r) => r.outputTokens),
    reasoningTokens: meanOf((r) => r.reasoningTokens),
  };
}
export type EffortSummary = ReturnType<typeof summarizeEffort>;

const ms = (n: number | null) => (n === null ? "—" : `${Math.round(n)} ms`);
const seconds = (n: number) => `${Math.round(n / 1000)} s`;

/** « Tarda un 41 % más (p50) y gasta 2.0 veces los tokens de salida.» (or less), when there is data. */
function costNote(s: EffortSummary, base: EffortSummary): string {
  const parts: string[] = [];
  if (s.latency.p50 !== null && base.latency.p50) {
    const change = Math.round((100 * (s.latency.p50 - base.latency.p50)) / base.latency.p50);
    parts.push(`tarda un ${Math.abs(change)} % ${change >= 0 ? "más" : "menos"} (p50)`);
  }
  if (s.outputTokens !== null && base.outputTokens) {
    parts.push(`gasta ${(s.outputTokens / base.outputTokens).toFixed(1)} veces los tokens de salida`);
  }
  if (parts.length === 0) return "";
  const text = parts.join(" y ");
  return ` ${text[0].toUpperCase()}${text.slice(1)}.`;
}

/**
 * Change from `current` only to an effort that fits in the 8 s of «Comprobar» (no more calls over
 * the limit than `current`, p95 under it, no more failed calls) AND is clearly better: +2 hits, or the same hits
 * with the ambiguous cases' mean confidence 0.1 lower. Otherwise, stay.
 */
export function recommendEffort(
  summaries: EffortSummary[],
  current: string,
): { effort: string; base: string; change: boolean; reasons: string[] } {
  const base = summaries.find((s) => s.effort === current) ?? summaries[0];
  const confidenceDrop = (s: EffortSummary) => (base.ambiguous.meanConfidence ?? 0) - (s.ambiguous.meanConfidence ?? 0);
  const fits = (s: EffortSummary) =>
    s.latency.overLimit <= base.latency.overLimit &&
    (s.latency.p95 ?? Infinity) < DIAGNOSE_LIMIT_MS &&
    s.failed <= base.failed;
  const better = (s: EffortSummary) =>
    s.hits >= base.hits + MIN_EXTRA_HITS || (s.hits >= base.hits && confidenceDrop(s) >= MIN_CONFIDENCE_DROP - 1e-9);

  const reasons = summaries
    .filter((s) => s !== base)
    .map((s) => {
      const diff = s.hits - base.hits;
      const head =
        `\`${s.effort}\`: ${s.hits}/${s.cases} aciertos (${diff >= 0 ? "+" : ""}${diff} frente a \`${base.effort}\`), ` +
        `p50 ${ms(s.latency.p50)} y p95 ${ms(s.latency.p95)} (con \`${base.effort}\`: ${ms(base.latency.p50)} y ${ms(base.latency.p95)}), ` +
        `${s.latency.overLimit} de más de 8 s y confianza media en los ambiguos ${fmt(s.ambiguous.meanConfidence)}.` +
        costNote(s, base);
      if (!fits(s)) {
        const why =
          s.failed > base.failed
            ? `falla más llamadas (${s.failed} frente a ${base.failed})`
            : s.latency.overLimit > base.latency.overLimit
              ? `${s.latency.overLimit} ${s.latency.overLimit === 1 ? "diagnóstico se perdería" : "diagnósticos se perderían"} en la app por pasar de 8 s (con \`${base.effort}\`: ${base.latency.overLimit})`
              : "su p95 llega a los 8 s";
        return `${head} **No cabe**: ${why}.`;
      }
      if (!better(s)) {
        return (
          `${head} Cabe en los 8 s, pero **no mejora lo bastante**: haría falta +${MIN_EXTRA_HITS} aciertos, ` +
          `o los mismos con la confianza en los ambiguos ${MIN_CONFIDENCE_DROP.toFixed(1)} más baja.`
        );
      }
      return `${head} **Cabe en los 8 s y mejora.**`;
    });

  const winner = summaries
    .filter((s) => s !== base && fits(s) && better(s))
    .sort((a, b) => b.hits - a.hits || (a.latency.p50 ?? 0) - (b.latency.p50 ?? 0))[0];
  return { effort: (winner ?? base).effort, base: base.effort, change: winner !== undefined, reasons };
}

export type EffortMeta = {
  model: string;
  date: string;
  /** The effort the app uses now (OPENAI_REASONING_EFFORT, `low` by default). */
  current: string;
  concurrency: number;
  timeoutMs: number;
  limited: boolean;
  /** Efforts the model rejected, with the reason. */
  skipped: { effort: string; reason: string }[];
};

export function renderEffortReport(runs: EffortRun[], categories: readonly string[], meta: EffortMeta): string {
  const s = runs.map((run) => summarizeEffort(run, categories));
  const rec = recommendEffort(s, meta.current);
  const cols = (cell: (x: EffortSummary) => string) => `| ${s.map(cell).join(" | ")} |`;
  const tokens = (n: number | null) => (n === null ? "—" : String(Math.round(n)));
  const first = runs[0]?.rows ?? [];
  const differs = first
    .map((row, i) => ({ row, byEffort: runs.map((r) => r.rows[i]) }))
    .filter(({ byEffort }) => new Set(byEffort.map((r) => r.predicted)).size > 1);

  const lines: (string | null)[] = [
    "# Esfuerzo de razonamiento del Diagnosticador: ¿`low` o `medium`?",
    "",
    `- Fecha: ${meta.date}`,
    `- Modelo: \`${meta.model}\``,
    `- Esfuerzo que usa la app ahora: \`${meta.current}\``,
    `- Casos: ${s[0]?.cases ?? 0} por esfuerzo (claros de \`lib/seed/attempts.json\` y difíciles de \`lib/seed/attempts-dificiles.json\`)` +
      (meta.limited ? " · con `--limit`: muestra parcial" : ""),
    ...meta.skipped.map((k) => `- \`${k.effort}\`: no se ha medido, ${k.reason}`),
    "",
    "Generado con `npm run eval:comparar`. Cada esfuerzo diagnostica los mismos casos, igual que `npm run eval:diagnosticador`.",
    "",
    "## Resultados",
    "",
    `| | ${s.map((x) => `\`${x.effort}\``).join(" | ")} |`,
    `|---|${s.map(() => "---").join("|")}|`,
    `| Casos claros: acierto ${cols((x) => `${pct(x.clear.hits, x.clear.total)} (${x.clear.hits}/${x.clear.total})`)}`,
    `| Ambiguos: acierto ${cols((x) => `${pct(x.ambiguous.hits, x.ambiguous.total)} (${x.ambiguous.hits}/${x.ambiguous.total})`)}`,
    `| Ambiguos: confianza media ${cols((x) => fmt(x.ambiguous.meanConfidence))}`,
    `| \`other\`: acierto (dice \`other\`) ${cols((x) => `${pct(x.other.hits, x.other.total)} (${x.other.hits}/${x.other.total})`)}`,
    `| \`other\`: fuera de los grupos ${cols((x) => `${x.other.staysOut}/${x.other.total}`)}`,
    `| **Aciertos en total** ${cols((x) => `**${x.hits}/${x.cases}**`)}`,
    `| Latencia p50 ${cols((x) => ms(x.latency.p50))}`,
    `| Latencia p95 ${cols((x) => ms(x.latency.p95))}`,
    `| Casos de más de 8 s ${cols((x) => `${x.latency.overLimit}/${x.latency.calls}`)}`,
    `| Tiempo total (suma de las llamadas) ${cols((x) => seconds(x.latency.totalMs))}`,
    `| Tokens de salida por diagnóstico (media) ${cols((x) => tokens(x.outputTokens))}`,
    `| · de ellos, de razonamiento ${cols((x) => tokens(x.reasoningTokens))}`,
    s.some((x) => x.failed > 0) ? `| Llamadas fallidas ${cols((x) => String(x.failed))}` : null,
    "",
    "## Casos en los que no coinciden",
    "",
    differs.length === 0
      ? "Todos los esfuerzos dicen lo mismo en todos los casos."
      : [
          `| Ejercicio | Se acepta | ${runs.map((r) => `\`${r.effort}\``).join(" | ")} |`,
          `|---|---|${runs.map(() => "---").join("|")}|`,
          ...differs.map(
            ({ row, byEffort }) =>
              `| \`${row.exerciseId}\` | ${row.accepted.map((c) => `\`${c}\``).join(" o ")} | ` +
              byEffort
                .map((r) => (r.predicted === null ? "(falló)" : `${isHit(r) ? "✔" : "✘"} \`${r.predicted}\` ${fmt(r.confidence)}`))
                .join(" | ") +
              " |",
          ),
        ].join("\n"),
    "",
    "## Recomendación",
    "",
    rec.change
      ? `**Proponemos pasar a \`${rec.effort}\`.** Lo deciden los humanos: esta evaluación no cambia el valor por defecto (\`OPENAI_REASONING_EFFORT\`).`
      : `**Nos quedamos en \`${rec.effort}\`.** Ningún otro esfuerzo mejora lo bastante cabiendo en los 8 s de «Comprobar».`,
    "",
    ...rec.reasons.map((r) => `- ${r}`),
    s.length > 1 && s.every((x) => (x.ambiguous.meanConfidence ?? 0) >= 0.9)
      ? `- Con todos los esfuerzos, la confianza media en los ambiguos sigue en 0.9 o más: subir el esfuerzo no corrige la sobreconfianza. Para eso hace falta otra cosa (por ejemplo, el umbral de ${GROUP_MIN_CONFIDENCE.toFixed(1)} de los grupos o cambiar el prompt), no más razonamiento.`
      : null,
    "",
    `Criterio, fijado antes de la pasada completa: solo se cambia a un esfuerzo que **cabe** (no pasa de 8 s en más casos que \`${rec.base}\`, su p95 queda por debajo y no falla más) ` +
      `y que **mejora claramente**: +${MIN_EXTRA_HITS} aciertos, o los mismos con la confianza media en los ambiguos ` +
      `${MIN_CONFIDENCE_DROP.toFixed(1)} más baja, porque la sobreconfianza es nuestro límite conocido.`,
    "",
    "## Cómo se midió",
    "",
    `- Una pasada por esfuerzo, con ${meta.concurrency} llamadas a la vez, como \`eval:diagnosticador\`.`,
    `- La latencia es la de cada llamada vista desde aquí, con la red incluida. Para medir la real, el límite sube a ${seconds(meta.timeoutMs)} en la evaluación. En la app, lo que pasa de 8 s se pierde: el intento se guarda sin diagnóstico.`,
    "- Los tokens salen de `usage` de la API de Responses.",
    "- Son pocos casos y una sola pasada: entre dos pasadas iguales pueden cambiar 1 o 2 casos. Por eso el criterio pide al menos 2 aciertos más.",
    "",
  ];
  return lines.filter((l) => l !== null).join("\n");
}
