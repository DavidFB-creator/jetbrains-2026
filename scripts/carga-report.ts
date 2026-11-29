/**
 * Pure part of `npm run carga` (scripts/carga.ts): options, latencies, error classes and
 * docs/carga.md. No I/O here, so it can be tested.
 */
import { UserError } from "./errores";
import { DIAGNOSE_LIMIT_MS, percentile } from "./eval-report";

export type CargaArgs = { url: string; sizes: number[]; log: string | null; informe: boolean };

/** --url URL (default http://localhost:3000) · --alumnos 25 or 10,25,40 · --log server.log · --informe */
export function parseCargaArgs(argv: string[]): CargaArgs {
  const value = (flag: string) => {
    const i = argv.indexOf(flag);
    if (i < 0) return null;
    const v = argv[i + 1];
    if (v === undefined || v.startsWith("--")) throw new UserError(`${flag} necesita un valor.`);
    return v;
  };
  const url = (value("--url") ?? "http://localhost:3000").replace(/\/$/, "");
  if (!/^https?:\/\/.+/.test(url)) throw new UserError(`--url tiene que empezar por http:// (por ejemplo, --url http://localhost:3088).`);
  const sizes = (value("--alumnos") ?? "25").split(",").map((s) => Number(s.trim()));
  if (sizes.some((n) => !Number.isInteger(n) || n < 1 || n > 200)) {
    throw new UserError("--alumnos tiene que ser un número entre 1 y 200, o varios separados por comas (--alumnos 10,25,40).");
  }
  return { url, sizes, log: value("--log"), informe: argv.includes("--informe") };
}

/** One request: how long it took and its HTTP status (`null` if it didn't get an answer). */
export type Sample = { ms: number; status: number | null; error?: string };

export function latency(samples: readonly Sample[]) {
  const ms = samples.map((s) => s.ms);
  return {
    n: ms.length,
    p50: percentile(ms, 50),
    p95: percentile(ms, 95),
    max: ms.length ? Math.max(...ms) : null,
    over8: ms.filter((v) => v > DIAGNOSE_LIMIT_MS).length,
  };
}

export const ERROR_KINDS = ["429", "sqlite_busy", "timeout", "5xx", "otro"] as const;
export type ErrorKind = (typeof ERROR_KINDS)[number];
export type ErrorCounts = Record<ErrorKind, number>;
const zero = (): ErrorCounts => ({ "429": 0, sqlite_busy: 0, timeout: 0, "5xx": 0, otro: 0 });

/** The class of one error, from its text (an OpenAI error, a libsql error, a fetch error…). */
export function classifyError(text: string): ErrorKind {
  if (/\b429\b|rate[ _-]?limit/i.test(text)) return "429";
  if (/SQLITE_BUSY|database is locked/i.test(text)) return "sqlite_busy";
  if (/timed? ?out|timeout|ETIMEDOUT|AbortError/i.test(text)) return "timeout";
  if (/\b5\d\d\b/.test(text)) return "5xx";
  return "otro";
}

/** Errors seen by the client: a 5xx answer, or no answer at all. */
export function clientErrors(samples: readonly Sample[]): ErrorCounts {
  const counts = zero();
  for (const s of samples) {
    if (s.status === null) counts[classifyError(s.error ?? "")]++;
    else if (s.status >= 500) counts["5xx"]++;
  }
  return counts;
}

export type ServerErrors = { diagnosticador: ErrorCounts; tutor: ErrorCounts; rutas: ErrorCounts };

/**
 * Errors in the server's log, one line per failed call: `Diagnosticador: <Error…>` and
 * `Tutor: <Error…>` (lib/ai), and Next's `⨯ …` for a route that answered 500. The hint lines
 * that follow them (`Diagnosticador: La clave…`) are not errors of their own.
 */
export function serverErrors(log: string): ServerErrors {
  const result: ServerErrors = { diagnosticador: zero(), tutor: zero(), rutas: zero() };
  for (const line of log.split(/\r?\n/)) {
    const ai = /^(Diagnosticador|Tutor): (.*)$/.exec(line.trim());
    if (ai && /\b\w*Error\b|^\[/.test(ai[2])) {
      result[ai[1] === "Diagnosticador" ? "diagnosticador" : "tutor"][classifyError(ai[2])]++;
    } else if (/^\s*⨯/.test(line)) {
      result.rutas[classifyError(line)]++;
    }
  }
  return result;
}

export type CargaRun = {
  n: number;
  intento: Sample[];
  tutor: Sample[];
  /** Failed attempts that ended up without a row in `diagnoses`. */
  withoutDiagnosis: number;
  /** `null` when the run had no --log. */
  server: ServerErrors | null;
};

export type CargaMeta = { date: string; model: string; effort: string; url: string };

const ms = (n: number | null) => (n === null ? "—" : `${Math.round(n)} ms`);
const total = (c: ErrorCounts) => ERROR_KINDS.reduce((sum, k) => sum + c[k], 0);
const sum = (a: ErrorCounts, b: ErrorCounts): ErrorCounts =>
  Object.fromEntries(ERROR_KINDS.map((k) => [k, a[k] + b[k]])) as ErrorCounts;

/** What failed in a run, for the conclusions: all its errors, client and server, by class. */
export function runErrors(run: CargaRun): ErrorCounts {
  let all = sum(clientErrors(run.intento), clientErrors(run.tutor));
  if (run.server) all = sum(sum(all, run.server.diagnosticador), sum(run.server.tutor, run.server.rutas));
  return all;
}

/** Conclusions and proposals, one per class of error that appeared. */
export function conclusions(runs: readonly CargaRun[]): string[] {
  const all = runs.reduce((acc, r) => sum(acc, runErrors(r)), zero());
  const lost = runs.reduce((acc, r) => acc + r.withoutDiagnosis, 0);
  const slow = runs.reduce((acc, r) => acc + latency(r.intento).over8, 0);
  const lines: string[] = [];
  if (all["429"] > 0) {
    lines.push(`**429 de OpenAI (${all["429"]})**: hay que reintentar con espera (por ejemplo, 1 reintento a los 1–2 s) dentro de los 8 s del Diagnosticador, o limitar cuántas llamadas van a la vez.`);
  }
  if (all.sqlite_busy > 0) {
    lines.push(`**SQLITE_BUSY (${all.sqlite_busy})**: poner \`PRAGMA busy_timeout\` (y valorar WAL) al abrir la base de datos en \`lib/db/index.ts\`.`);
  }
  if (all.timeout > 0) {
    lines.push(`**Timeouts (${all.timeout})**: las llamadas al Diagnosticador pasan de 8 s cuando van muchas a la vez. Arreglo: una cola pequeña que limite las llamadas simultáneas, o subir el límite solo si «Comprobar» puede esperar más.`);
  }
  if (all["5xx"] + all.otro > 0) {
    lines.push(`**Otros errores (${all["5xx"] + all.otro})**: mirar el log del servidor antes de proponer nada.`);
  }
  if (lines.length === 0) {
    lines.push("**No ha fallado nada**: ni 429, ni `SQLITE_BUSY`, ni timeouts, ni 5xx. No hace falta ningún arreglo para estos tamaños de clase.");
  }
  if (lost > 0) lines.push(`En total, **${lost} intentos se quedaron sin diagnóstico**: esos alumnos no salen en los grupos hasta su siguiente fallo.`);
  if (slow > 0) lines.push(`**${slow} «Comprobar» tardaron más de 8 s** desde el navegador.`);
  return lines;
}

export function renderCargaReport(runs: readonly CargaRun[], meta: CargaMeta): string {
  const counts = (c: ErrorCounts) => ERROR_KINDS.map((k) => String(c[k])).join(" | ");
  const lines: (string | null)[] = [
    "# Carga: muchos alumnos pulsan «Comprobar» a la vez",
    "",
    `- Fecha: ${meta.date}`,
    `- Modelo: \`${meta.model}\` · esfuerzo \`${meta.effort}\``,
    `- Servidor: \`next start\` (build de producción) en ${meta.url}, con su propia base de datos`,
    "",
    "Generado con `npm run carga`. En cada ronda se crean N alumnos y, **todos a la vez**, cada uno manda un intento fallido de «Los escalones del tobogán» (`POST /api/intento`, que espera al Diagnosticador, con un límite de 8 s). Después, también a la vez, cada uno escribe al Tutor (`POST /api/tutor`). Las latencias son las que ve el navegador.",
    "",
    "## Resultados",
    "",
    "| Alumnos a la vez | «Comprobar»: p50 · p95 · máx | > 8 s | Sin diagnóstico | Tutor: p50 · p95 · máx | > 8 s |",
    "|---|---|---|---|---|---|",
    ...runs.map((r) => {
      const i = latency(r.intento);
      const t = latency(r.tutor);
      return `| ${r.n} | ${ms(i.p50)} · ${ms(i.p95)} · ${ms(i.max)} | ${i.over8} | ${r.withoutDiagnosis} de ${r.n} | ${ms(t.p50)} · ${ms(t.p95)} · ${ms(t.max)} | ${t.over8} |`;
    }),
    "",
    "## Errores",
    "",
    "Del cliente: respuestas 5xx o peticiones sin respuesta. Del servidor (de su log): una línea por cada llamada fallida del Diagnosticador o del Tutor, y por cada ruta que respondió 500.",
    "",
    `| Alumnos | Dónde | ${ERROR_KINDS.map((k) => (k === "sqlite_busy" ? "`SQLITE_BUSY`" : k === "otro" ? "otros" : k)).join(" | ")} |`,
    `|---|---|${ERROR_KINDS.map(() => "---").join("|")}|`,
    ...runs.flatMap((r) => [
      `| ${r.n} | Cliente: «Comprobar» | ${counts(clientErrors(r.intento))} |`,
      `| ${r.n} | Cliente: Tutor | ${counts(clientErrors(r.tutor))} |`,
      ...(r.server
        ? [
            `| ${r.n} | Servidor: Diagnosticador | ${counts(r.server.diagnosticador)} |`,
            `| ${r.n} | Servidor: Tutor | ${counts(r.server.tutor)} |`,
            `| ${r.n} | Servidor: rutas (500) | ${counts(r.server.rutas)} |`,
          ]
        : [`| ${r.n} | Servidor | sin log (\`--log\`) | | | | |`]),
    ]),
    "",
    "## Conclusiones",
    "",
    ...conclusions(runs).map((l) => `- ${l}`),
    "",
    `Errores en total por ronda: ${runs.map((r) => `${r.n} alumnos → ${total(runErrors(r))}`).join(" · ")}.`,
    "",
    "## Cómo se midió",
    "",
    "- Con un servidor de medida aparte, con su propia base de datos y su log: `DATABASE_URL=file:data/carga.db npx next start -p 3088 > data/carga-server.log 2>&1`. Después, `npm run carga -- --url http://localhost:3088 --alumnos 10,25,40 --log data/carga-server.log --informe`.",
    `- Las rondas van una detrás de otra y, dentro de cada ronda, todos a la vez. La IA es la real: unas ${3 * runs.reduce((acc, r) => acc + r.n, 0)} llamadas a OpenAI (por alumno, su diagnóstico, el Tutor y el rediagnóstico que lanza el Tutor).`,
    "- Servidor y alumnos en el mismo equipo y un solo proceso de Node: no mide la wifi de un aula, solo la IA y la base de datos.",
    "",
  ];
  return lines.filter((l) => l !== null).join("\n");
}
