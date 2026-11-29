/**
 * Evaluates the Diagnosticador against the labeled attempts of lib/seed/attempts.json,
 * without the database, and writes docs/eval-diagnosticador.md.
 *
 *   npm run eval:diagnosticador                       # all attempts, with OPENAI_REASONING_EFFORT
 *   npm run eval:diagnosticador -- --limit 10         # quick sample (10 clear + 10 hard), to spend less
 *   npm run eval:diagnosticador -- --esfuerzo medium  # the same with another reasoning effort
 *   npm run eval:comparar                             # low, medium and minimal → docs/eval-esfuerzo.md
 *   npm run eval:diagnosticador -- --comparar low,medium
 *   npm run eval:diagnosticador -- --prompt calibrado # the same with the prompt variant of #131
 *   npm run eval:diagnosticador -- --idioma ca        # the sentence for the teacher in Catalan (#277)
 *                                                     # → docs/eval-diagnosticador-ca.md
 *   npm run eval:calibracion                          # actual vs calibrado, 2 passes + demo groups
 *                                                     # → docs/eval-calibracion.md (~8 min)
 *   npm run eval:calibracion -- --pasadas 1 --sin-grupos   # quicker, without demo:preparar
 *
 * eval:calibracion runs `demo:preparar` on port 3077 (data/demo.db): don't run it while a demo is on.
 *
 * Clear cases: lib/seed/attempts.json (one typical error each). Hard cases:
 * lib/seed/attempts-dificiles.json (ambiguous, or none of the typical errors).
 *
 * Needs OPENAI_API_KEY and OPENAI_MODEL in .env.local. Runs with the `react-server`
 * condition (see package.json) so the server-only modules can be imported.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type OpenAI from "openai";
import type { Response } from "openai/resources/responses/responses";
import { DIAGNOSE_PROMPTS, diagnose, isDiagnosePrompt, type DiagnosePrompt } from "@/lib/ai/diagnosticador";
import { aiErrorHint, EFFORTS, getAiClient, type AiClient } from "@/lib/ai/client";
import { esIdioma, IDIOMA_POR_DEFECTO, IDIOMAS, type Idioma } from "@/lib/ai/idioma";
import { getExercises, getMisconceptions } from "@/lib/exercises";
import type { ApiGroup } from "@/lib/seed/resolver";
import { runPython } from "@/lib/seed/python";
import { MISCONCEPTION_IDS, type Exercise, type Misconception } from "@/lib/types";
import { parsePidFile } from "./demo-report";
import { generateCode } from "@/lib/profesor/acceso";
import { runScript, UserError } from "./errores";
import { profesorHeaders, scriptProfesorCode } from "./profesor";
import {
  groupStats,
  latencyStats,
  renderCalibrationReport,
  renderEffortReport,
  renderReport,
  type CalibrationRun,
  type EffortRun,
  type EvalRow,
  type GroupRun,
} from "./eval-report";

const OUT = path.join("docs", "eval-diagnosticador.md");
/** With --idioma ca or en, the report goes to its own file: the main one stays the castellano one. */
const outFor = (idioma: Idioma) => (idioma === IDIOMA_POR_DEFECTO ? OUT : path.join("docs", `eval-diagnosticador-${idioma}.md`));
const OUT_COMPARE = path.join("docs", "eval-esfuerzo.md");
const OUT_CALIBRATION = path.join("docs", "eval-calibracion.md");
/** eval:calibracion measures the demo's groups here, away from a demo on the usual 3000. */
const DEMO_PORT = 3077;
const CONCURRENCY = 4;
/** When comparing efforts, the limit goes up from the app's 8 s so the real latency can be measured. */
const COMPARE_TIMEOUT_MS = 30_000;

type SeedAttempt = { exerciseId: string; answer: string; studentMessage: string; expectedCategory: string };
type HardAttempt = { exerciseId: string; answer: string; studentMessage: string; acceptedCategories: string[]; note: string };
/** One case to diagnose, clear or hard. */
type Case = Pick<EvalRow, "exerciseId" | "set" | "accepted" | "note"> & { answer: string; studentMessage: string };
/** `default` = don't send `reasoning` (as OPENAI_REASONING_EFFORT=default). */
type Effort = (typeof EFFORTS)[number] | "default";

function readLimit(argv: string[]): number | null {
  const i = argv.indexOf("--limit");
  if (i < 0) return null;
  const n = Number(argv[i + 1]);
  if (!Number.isInteger(n) || n < 1) throw new UserError("--limit tiene que ser un número entero ≥ 1");
  return n;
}

function toEffort(value: string, flag: string): Effort {
  const valid: readonly string[] = [...EFFORTS, "default"];
  if (!valid.includes(value)) throw new UserError(`${flag}: «${value}» no es un esfuerzo. Usa uno de estos: ${valid.join(", ")}.`);
  return value as Effort;
}

/** --esfuerzo X: one run with that effort instead of OPENAI_REASONING_EFFORT. */
function readEffort(argv: string[]): Effort | null {
  const i = argv.indexOf("--esfuerzo");
  return i < 0 ? null : toEffort(argv[i + 1] ?? "", "--esfuerzo");
}

/** --comparar low,medium: one run per effort and docs/eval-esfuerzo.md. */
function readCompare(argv: string[]): Effort[] | null {
  const i = argv.indexOf("--comparar");
  if (i < 0) return null;
  const efforts = [...new Set((argv[i + 1] ?? "").split(",").map((e) => e.trim()).filter(Boolean))];
  if (efforts.length < 2) throw new UserError("--comparar necesita al menos dos esfuerzos, por ejemplo --comparar low,medium");
  return efforts.map((e) => toEffort(e, "--comparar"));
}

/** --prompt X: one run with that prompt of the Diagnosticador instead of the app's (#131). */
function readPrompt(argv: string[]): DiagnosePrompt | null {
  const i = argv.indexOf("--prompt");
  if (i < 0) return null;
  const value = argv[i + 1] ?? "";
  if (!isDiagnosePrompt(value)) {
    throw new UserError(`--prompt: «${value}» no es un prompt. Usa uno de estos: ${Object.keys(DIAGNOSE_PROMPTS).join(", ")}.`);
  }
  return value;
}

/** --idioma ca|es|en: the language of the sentence for the teacher (#277). Castellano by default. */
function readIdioma(argv: string[]): Idioma {
  const i = argv.indexOf("--idioma");
  if (i < 0) return IDIOMA_POR_DEFECTO;
  const value = argv[i + 1] ?? "";
  if (!esIdioma(value)) throw new UserError(`--idioma: «${value}» no es un idioma. Usa uno de estos: ${IDIOMAS.join(", ")}.`);
  return value;
}

/** --calibracion [--pasadas N] [--sin-grupos]: actual vs calibrado and docs/eval-calibracion.md. */
function readCalibration(argv: string[]): { passes: number; groups: boolean } | null {
  if (!argv.includes("--calibracion")) {
    if (argv.includes("--pasadas") || argv.includes("--sin-grupos")) throw new UserError("--pasadas y --sin-grupos solo valen con --calibracion.");
    return null;
  }
  let passes = 2;
  const i = argv.indexOf("--pasadas");
  if (i >= 0) {
    passes = Number(argv[i + 1]);
    if (!Number.isInteger(passes) || passes < 1) throw new UserError("--pasadas tiene que ser un número entero ≥ 1");
  }
  return { passes, groups: !argv.includes("--sin-grupos") };
}

/** With --limit, takes one attempt of each typical error in turn, so the sample covers all of them. */
function sample(items: SeedAttempt[], limit: number | null): SeedAttempt[] {
  if (limit === null || limit >= items.length) return items;
  const groups = new Map<string, SeedAttempt[]>();
  for (const item of items) groups.set(item.expectedCategory, [...(groups.get(item.expectedCategory) ?? []), item]);
  const queues = [...groups.values()];
  const picked: SeedAttempt[] = [];
  for (let round = 0; picked.length < limit; round++) {
    for (const queue of queues) if (round < queue.length && picked.length < limit) picked.push(queue[round]);
  }
  return picked;
}

const withEffort = (ai: AiClient, effort: Effort): AiClient => ({
  ...ai,
  reasoningEffort: effort === "default" ? undefined : effort,
});

/**
 * The same client, but it writes the tokens of each answer in `row` and, if `timeoutMs` is
 * given, uses that limit instead of the app's one. Only for the evaluation.
 */
function measured(ai: AiClient, row: EvalRow, timeoutMs?: number): AiClient {
  const responses = ai.client.responses;
  const create = async (body: unknown, options?: Record<string, unknown>) => {
    const response = (await responses.create(
      body as never,
      (timeoutMs ? { ...options, timeout: timeoutMs } : options) as never,
    )) as Response;
    row.outputTokens = response.usage?.output_tokens;
    row.reasoningTokens = response.usage?.output_tokens_details?.reasoning_tokens;
    return response;
  };
  return { ...ai, client: { responses: { create } } as unknown as OpenAI };
}

type Context = { exercises: Map<string, Exercise>; misconceptions: Misconception[] };

/** Diagnoses every case (CONCURRENCY at a time) and measures each call. Rows keep the order of `cases`. */
async function runCases(
  cases: Case[],
  ai: AiClient,
  ctx: Context,
  timeoutMs?: number,
  prompt?: DiagnosePrompt,
  idioma: Idioma = IDIOMA_POR_DEFECTO,
): Promise<EvalRow[]> {
  const rows: EvalRow[] = new Array(cases.length);
  let next = 0;
  async function worker() {
    while (next < cases.length) {
      const i = next++;
      const attempt = cases[i];
      const exercise = ctx.exercises.get(attempt.exerciseId);
      if (!exercise) throw new UserError(`El ejercicio ${attempt.exerciseId} no existe: revisa lib/seed/attempts*.json.`);
      const row: EvalRow = {
        exerciseId: attempt.exerciseId,
        set: attempt.set,
        accepted: attempt.accepted,
        note: attempt.note,
        predicted: null,
        confidence: null,
      };
      const input = {
        exercise,
        answer: attempt.answer,
        output: exercise.type === "predict" ? "" : runPython(attempt.answer),
        timedOut: false,
        conversation: attempt.studentMessage ? [{ role: "student" as const, text: attempt.studentMessage }] : [],
        misconceptions: ctx.misconceptions,
        previous: [],
        idioma,
      };
      const start = performance.now();
      try {
        // Without --prompt, `undefined`: diagnose() picks the app's prompt, as before.
        const diagnosis = await diagnose(input, measured(ai, row, timeoutMs), prompt);
        row.predicted = diagnosis.category;
        row.confidence = diagnosis.confidence;
      } catch (error) {
        console.error(`  ✘ ${attempt.exerciseId}: ${(error as Error).message}`);
      }
      row.ms = Math.round(performance.now() - start);
      rows[i] = row;
      const mark = row.predicted === null ? "✘" : row.accepted.includes(row.predicted) ? "✔" : "·";
      console.log(
        `  ${mark} [${row.set}] ${row.exerciseId}: se acepta ${row.accepted.join(" o ")}, dice ${row.predicted ?? "(error)"} ` +
          `(${row.confidence?.toFixed(2) ?? "—"})`,
      );
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return rows;
}

function printLatency(rows: EvalRow[]) {
  const l = latencyStats(rows);
  console.log(`Latencia: p50 ${l.p50} ms · p95 ${l.p95} ms · total ${Math.round(l.totalMs / 1000)} s · ${l.overLimit} de más de 8 s`);
}

/** null if the model takes this effort; otherwise why not (the API rejects `reasoning.effort`). */
async function unsupported(ai: AiClient, effort: Effort): Promise<string | null> {
  if (effort === "default") return null;
  try {
    await ai.client.responses.create(
      { model: ai.model, reasoning: { effort }, input: "Responde solo: ok", max_output_tokens: 64 },
      { timeout: COMPARE_TIMEOUT_MS, maxRetries: 0 },
    );
    return null;
  } catch (error) {
    const e = error as { status?: number; param?: string | null };
    if (e.status === 400 && e.param?.startsWith("reasoning")) return `porque el modelo no lo admite (la API rechaza \`reasoning.effort: ${effort}\`).`;
    // A bad key or a model without access: say what to change in .env.local, without the stack.
    const hint = aiErrorHint(error);
    if (hint) throw new UserError(hint);
    throw error;
  }
}

const lastLines = (text: string, n = 12) => text.trim().split(/\r?\n/).slice(-n).join("\n");

/** GET with a few retries: one connection hiccup must not throw away minutes of evaluation. */
async function getJsonWithRetries<T>(url: string, tries = 5): Promise<T> {
  let last: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      // /api/clase/* needs the teacher code (#159): measureGroups() leaves it in PROFESOR_CODIGO.
      const res = await fetch(url, {
        signal: AbortSignal.timeout(15_000),
        headers: profesorHeaders(process.env.PROFESOR_CODIGO ?? null),
      });
      if (res.ok) return (await res.json()) as T;
      last = new Error(`respondió ${res.status}`);
    } catch (error) {
      last = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 2_000));
  }
  const e = last as Error & { cause?: { code?: string } };
  throw new UserError(`No he podido leer ${url} después de ${tries} intentos: ${e.message}${e.cause?.code ? ` (${e.cause.code})` : ""}.`);
}

/**
 * One complete `demo:preparar` (port 3077) with the server on `variant`, and the groups the
 * teacher would see. Stops that server afterwards, and only that one.
 */
async function measureGroups(variant: DiagnosePrompt, pass: number): Promise<GroupRun> {
  console.log(`\nGrupos de la demo · prompt ${variant} · pasada ${pass}: npm run demo:preparar -- --port ${DEMO_PORT} (≈1 min)…`);
  // The same teacher code for demo:preparar's server and for reading its groups here (#159).
  process.env.PROFESOR_CODIGO ??= scriptProfesorCode() ?? generateCode();
  const prep = spawnSync(`npm run demo:preparar -- --port ${DEMO_PORT}`, {
    shell: true,
    encoding: "utf8",
    env: { ...process.env, DIAGNOSTICADOR_PROMPT: variant },
    stdio: ["ignore", "pipe", "pipe"],
  });
  try {
    if (prep.status !== 0) {
      throw new UserError(`Falló demo:preparar con el prompt ${variant}. Sus últimas líneas:\n${lastLines(`${prep.stdout}${prep.stderr}`)}`);
    }
    const base = `http://localhost:${DEMO_PORT}`;
    const { groups } = await getJsonWithRetries<{ groups: ApiGroup[] }>(`${base}/api/clase/grupos`);
    const { students } = await getJsonWithRetries<{ students: unknown[] }>(`${base}/api/clase/mapa`);
    const stats = groupStats(groups);
    console.log(`  ${stats.groups} grupos: ${stats.sizes.join(" · ") || "—"} · ${stats.inGroups} de ${students.length} alumnos en algún grupo`);
    return { variant, pass, stats, students: students.length };
  } finally {
    // Only if the .pid is of our port: never stop a demo someone has on 3000.
    const pidFile = path.join("data", "demo-server.pid");
    if (existsSync(pidFile) && parsePidFile(readFileSync(pidFile, "utf8"))?.port === DEMO_PORT) {
      spawnSync("npm run demo:parar", { shell: true, stdio: "ignore" });
    }
  }
}

async function main() {
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // Without .env.local, getAiClient() below explains what is missing.
  }
  const base = getAiClient();
  if (!base) throw new UserError("Faltan OPENAI_API_KEY u OPENAI_MODEL en .env.local.");

  const argv = process.argv.slice(2);
  const limit = readLimit(argv);
  const effort = readEffort(argv);
  const compare = readCompare(argv);
  const prompt = readPrompt(argv);
  const idioma = readIdioma(argv);
  const calibration = readCalibration(argv);
  if (calibration && (compare || prompt)) {
    throw new UserError("--calibracion ya compara los dos prompts: no va con --comparar ni con --prompt.");
  }
  const read = <T>(file: string) => JSON.parse(readFileSync(path.join("lib", "seed", file), "utf8")) as T;
  const all = read<SeedAttempt[]>("attempts.json");
  const allHard = read<HardAttempt[]>("attempts-dificiles.json");
  // --limit also caps the hard cases, so a quick run stays cheap.
  const attempts: Case[] = [
    ...sample(all, limit).map((a) => ({ ...a, set: "claro" as const, accepted: [a.expectedCategory] })),
    ...allHard.slice(0, limit ?? allHard.length).map((a) => ({ ...a, set: "dificil" as const, accepted: a.acceptedCategories })),
  ];
  const ctx: Context = {
    exercises: new Map((await getExercises()).map((e) => [e.id, e])),
    misconceptions: await getMisconceptions(),
  };
  const limited = limit !== null && (limit < all.length || limit < allHard.length);
  const date = new Date().toISOString().slice(0, 10);

  if (calibration) {
    const ai = effort ? withEffort(base, effort) : base;
    const variants: DiagnosePrompt[] = ["actual", "calibrado"];
    const runs: CalibrationRun[] = [];
    // Alternating the prompts, so a slow moment of the API doesn't fall on only one of them.
    for (let pass = 1; pass <= calibration.passes; pass++) {
      for (const variant of variants) {
        console.log(`\nPasada ${pass} · prompt ${variant}: ${attempts.length} intentos con ${ai.model}…`);
        const start = performance.now();
        const rows = await runCases(attempts, ai, ctx, COMPARE_TIMEOUT_MS, variant);
        runs.push({ variant, pass, rows, wallMs: Math.round(performance.now() - start) });
      }
    }
    const groupRuns: GroupRun[] = [];
    if (calibration.groups) {
      for (let pass = 1; pass <= calibration.passes; pass++) {
        for (const variant of variants) groupRuns.push(await measureGroups(variant, pass));
      }
    }
    const report = renderCalibrationReport(runs, groupRuns, MISCONCEPTION_IDS, {
      model: ai.model,
      date,
      effort: ai.reasoningEffort ?? "default",
      passes: calibration.passes,
      concurrency: CONCURRENCY,
      timeoutMs: COMPARE_TIMEOUT_MS,
      limited,
    });
    mkdirSync(path.dirname(OUT_CALIBRATION), { recursive: true });
    writeFileSync(OUT_CALIBRATION, report);
    console.log(`\nInforme guardado en ${OUT_CALIBRATION}`);
    return;
  }

  if (compare) {
    const runs: EffortRun[] = [];
    const skipped: { effort: string; reason: string }[] = [];
    for (const e of compare) {
      const ai = withEffort(base, e);
      const reason = await unsupported(ai, e);
      if (reason) {
        console.log(`\n${e}: no se mide, ${reason}`);
        skipped.push({ effort: e, reason });
        continue;
      }
      console.log(`\nEvaluando ${attempts.length} intentos con ${ai.model} y esfuerzo ${e}…`);
      const start = performance.now();
      const rows = await runCases(attempts, ai, ctx, COMPARE_TIMEOUT_MS);
      runs.push({ effort: e, rows, wallMs: Math.round(performance.now() - start) });
      printLatency(rows);
    }
    if (runs.length === 0) throw new UserError("El modelo no admite ninguno de esos esfuerzos.");
    const report = renderEffortReport(runs, MISCONCEPTION_IDS, {
      model: base.model,
      date,
      current: base.reasoningEffort ?? "default",
      concurrency: CONCURRENCY,
      timeoutMs: COMPARE_TIMEOUT_MS,
      limited,
      skipped,
    });
    mkdirSync(path.dirname(OUT_COMPARE), { recursive: true });
    writeFileSync(OUT_COMPARE, report);
    console.log(`\nInforme guardado en ${OUT_COMPARE}`);
    return;
  }

  const ai = effort ? withEffort(base, effort) : base;
  console.log(`Evaluando ${attempts.length} intentos con ${ai.model}${idioma === IDIOMA_POR_DEFECTO ? "" : `, con la frase para el profesor en ${idioma}`}…`);
  // Same limit as the app: a call over 8 s fails, as it would in «Comprobar».
  const rows = await runCases(attempts, ai, ctx, undefined, prompt ?? undefined, idioma);
  printLatency(rows);

  const report = renderReport(rows, MISCONCEPTION_IDS, {
    model: ai.model,
    date,
    totalClear: all.length,
    totalHard: allHard.length,
    limited,
    effort: effort ?? undefined,
    prompt: prompt ?? undefined,
  });
  const out = outFor(idioma);
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(out, report);
  console.log(`\nInforme guardado en ${out}`);
}

runScript(main);
