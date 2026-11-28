/**
 * Evaluates the Diagnosticador against the labeled attempts of lib/seed/attempts.json,
 * without the database, and writes docs/eval-diagnosticador.md.
 *
 *   npm run eval:diagnosticador               # all attempts
 *   npm run eval:diagnosticador -- --limit 10 # quick sample (10 clear + 10 hard), to spend less
 *
 * Clear cases: lib/seed/attempts.json (one typical error each). Hard cases:
 * lib/seed/attempts-dificiles.json (ambiguous, or none of the typical errors).
 *
 * Needs OPENAI_API_KEY and OPENAI_MODEL in .env.local. Runs with the `react-server`
 * condition (see package.json) so the server-only modules can be imported.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { diagnose } from "@/lib/ai/diagnosticador";
import { getAiClient } from "@/lib/ai/client";
import { getExercises, getMisconceptions } from "@/lib/exercises";
import { runPython } from "@/lib/seed/python";
import { MISCONCEPTION_IDS } from "@/lib/types";
import { renderReport, type EvalRow } from "./eval-report";

const OUT = path.join("docs", "eval-diagnosticador.md");
const CONCURRENCY = 4;

type SeedAttempt = { exerciseId: string; answer: string; studentMessage: string; expectedCategory: string };
type HardAttempt = { exerciseId: string; answer: string; studentMessage: string; acceptedCategories: string[]; note: string };
/** One case to diagnose, clear or hard. */
type Case = Pick<EvalRow, "exerciseId" | "set" | "accepted" | "note"> & { answer: string; studentMessage: string };

function readLimit(argv: string[]): number | null {
  const i = argv.indexOf("--limit");
  if (i < 0) return null;
  const n = Number(argv[i + 1]);
  if (!Number.isInteger(n) || n < 1) throw new Error("--limit tiene que ser un número entero ≥ 1");
  return n;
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

async function main() {
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // Without .env.local, getAiClient() below explains what is missing.
  }
  const ai = getAiClient();
  if (!ai) throw new Error("Faltan OPENAI_API_KEY u OPENAI_MODEL en .env.local.");

  const limit = readLimit(process.argv.slice(2));
  const read = <T>(file: string) => JSON.parse(readFileSync(path.join("lib", "seed", file), "utf8")) as T;
  const all = read<SeedAttempt[]>("attempts.json");
  const allHard = read<HardAttempt[]>("attempts-dificiles.json");
  // --limit also caps the hard cases, so a quick run stays cheap.
  const attempts: Case[] = [
    ...sample(all, limit).map((a) => ({ ...a, set: "claro" as const, accepted: [a.expectedCategory] })),
    ...allHard.slice(0, limit ?? allHard.length).map((a) => ({ ...a, set: "dificil" as const, accepted: a.acceptedCategories })),
  ];
  const exercises = new Map((await getExercises()).map((e) => [e.id, e]));
  const misconceptions = await getMisconceptions();

  console.log(`Evaluando ${attempts.length} intentos con ${ai.model}…`);
  const rows: EvalRow[] = new Array(attempts.length);
  let next = 0;
  async function worker() {
    while (next < attempts.length) {
      const i = next++;
      const attempt = attempts[i];
      const exercise = exercises.get(attempt.exerciseId);
      if (!exercise) throw new Error(`El ejercicio ${attempt.exerciseId} no existe`);
      const row: EvalRow = {
        exerciseId: attempt.exerciseId,
        set: attempt.set,
        accepted: attempt.accepted,
        note: attempt.note,
        predicted: null,
        confidence: null,
      };
      try {
        const diagnosis = await diagnose({
          exercise,
          answer: attempt.answer,
          output: exercise.type === "predict" ? "" : runPython(attempt.answer),
          timedOut: false,
          conversation: attempt.studentMessage ? [{ role: "student", text: attempt.studentMessage }] : [],
          misconceptions,
          previous: [],
        });
        row.predicted = diagnosis.category;
        row.confidence = diagnosis.confidence;
      } catch (error) {
        console.error(`  ✘ ${attempt.exerciseId}: ${(error as Error).message}`);
      }
      rows[i] = row;
      const mark = row.predicted === null ? "✘" : row.accepted.includes(row.predicted) ? "✔" : "·";
      console.log(
        `  ${mark} [${row.set}] ${row.exerciseId}: se acepta ${row.accepted.join(" o ")}, dice ${row.predicted ?? "(error)"} ` +
          `(${row.confidence?.toFixed(2) ?? "—"})`,
      );
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  const report = renderReport(rows, MISCONCEPTION_IDS, {
    model: ai.model,
    date: new Date().toISOString().slice(0, 10),
    totalClear: all.length,
    totalHard: allHard.length,
    limited: limit !== null && (limit < all.length || limit < allHard.length),
  });
  mkdirSync(path.dirname(OUT), { recursive: true });
  writeFileSync(OUT, report);
  console.log(`\nInforme guardado en ${OUT}`);
}

main().catch((error) => {
  console.error(`✘ ${(error as Error).message}`);
  process.exit(1);
});
