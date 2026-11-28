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
};

export type EvalMeta = { model: string; date: string; totalClear: number; totalHard: number; limited: boolean };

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
