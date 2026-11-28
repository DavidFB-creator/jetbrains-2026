/**
 * Evaluates the Diagnosticador against the labeled attempts of lib/seed/attempts.json,
 * without the database, and writes docs/eval-diagnosticador.md.
 *
 *   npm run eval:diagnosticador                       # all attempts, with OPENAI_REASONING_EFFORT
 *   npm run eval:diagnosticador -- --limit 10         # quick sample (10 clear + 10 hard), to spend less
 *   npm run eval:diagnosticador -- --esfuerzo medium  # the same with another reasoning effort
 *   npm run eval:comparar                             # low, medium and minimal → docs/eval-esfuerzo.md
 *   npm run eval:diagnosticador -- --comparar low,medium
 *
 * Clear cases: lib/seed/attempts.json (one typical error each). Hard cases:
 * lib/seed/attempts-dificiles.json (ambiguous, or none of the typical errors).
 *
 * Needs OPENAI_API_KEY and OPENAI_MODEL in .env.local. Runs with the `react-server`
 * condition (see package.json) so the server-only modules can be imported.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type OpenAI from "openai";
import type { Response } from "openai/resources/responses/responses";
import { diagnose } from "@/lib/ai/diagnosticador";
import { aiErrorHint, EFFORTS, getAiClient, type AiClient } from "@/lib/ai/client";
import { getExercises, getMisconceptions } from "@/lib/exercises";
import { runPython } from "@/lib/seed/python";
import { MISCONCEPTION_IDS, type Exercise, type Misconception } from "@/lib/types";
import { runScript, UserError } from "./errores";
import { latencyStats, renderEffortReport, renderReport, type EffortRun, type EvalRow } from "./eval-report";

const OUT = path.join("docs", "eval-diagnosticador.md");
const OUT_COMPARE = path.join("docs", "eval-esfuerzo.md");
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
async function runCases(cases: Case[], ai: AiClient, ctx: Context, timeoutMs?: number): Promise<EvalRow[]> {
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
      };
      const start = performance.now();
      try {
        const diagnosis = await diagnose(input, measured(ai, row, timeoutMs));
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
  console.log(`Evaluando ${attempts.length} intentos con ${ai.model}…`);
  // Same limit as the app: a call over 8 s fails, as it would in «Comprobar».
  const rows = await runCases(attempts, ai, ctx);
  printLatency(rows);

  const report = renderReport(rows, MISCONCEPTION_IDS, {
    model: ai.model,
    date,
    totalClear: all.length,
    totalHard: allHard.length,
    limited,
    effort: effort ?? undefined,
  });
  mkdirSync(path.dirname(OUT), { recursive: true });
  writeFileSync(OUT, report);
  console.log(`\nInforme guardado en ${OUT}`);
}

runScript(main);
