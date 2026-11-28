/**
 * Simulated class for the demo. Only uses the public API, never the database.
 *
 *   npm run seed:clase -- --students 20 --speed 1 --url http://localhost:3000
 *
 * Options:
 *   --students N   number of students (default 20)
 *   --speed X      speeds up the delays (default 1; with 10 it fills the panel in under a minute)
 *   --url URL      where the app is running (default http://localhost:3000)
 *   --tutor N      maximum calls to the Tutor in the whole run, to save the OpenAI key (default 3; 0 = none)
 *   --seed N       same seed, same class (default 1)
 *
 * The output of each wrong try is computed with the local python3 (as Pyodide would do in
 * the browser). Without python3 the output is sent empty.
 */
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { planClass, type Action, type SeedAttempt, type SeedExercise } from "./plan";

// `npm run seed:clase` always runs from the repository root.
const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, "lib", "exercises", "data");

function readArgs(argv: string[]) {
  const get = (flag: string, fallback: string) => {
    const i = argv.indexOf(flag);
    return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : fallback;
  };
  const num = (flag: string, fallback: number, min: number) => {
    const value = Number(get(flag, String(fallback)));
    if (!Number.isFinite(value) || value < min) throw new Error(`${flag} tiene que ser un número ≥ ${min}`);
    return value;
  };
  return {
    students: Math.floor(num("--students", 20, 1)),
    speed: num("--speed", 1, 0.1),
    url: get("--url", "http://localhost:3000").replace(/\/$/, ""),
    tutor: Math.floor(num("--tutor", 3, 0)),
    seed: Math.floor(num("--seed", 1, 0)),
  };
}

function loadExercises(): SeedExercise[] {
  return readdirSync(DATA_DIR)
    .filter((f) => f.endsWith(".json") && f !== "errores.json")
    .map((f) => JSON.parse(readFileSync(path.join(DATA_DIR, f), "utf8")) as SeedExercise);
}

let pythonMissing = false;
/** What the code prints (stdout + errors), like the Pyodide worker in the browser. */
function runPython(code: string): string {
  if (pythonMissing) return "";
  try {
    return execFileSync("python3", ["-I", "-c", code], { encoding: "utf8", timeout: 5_000, stdio: "pipe" });
  } catch (error) {
    const e = error as NodeJS.ErrnoException & { stdout?: string; stderr?: string };
    if (e.code === "ENOENT") {
      pythonMissing = true;
      console.warn("⚠ No encuentro python3: los intentos se envían con la salida vacía.");
      return "";
    }
    return `${e.stdout ?? ""}${e.stderr ?? ""}`;
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function post(url: string, body: unknown, cookie?: string): Promise<Response> {
  return fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    body: JSON.stringify(body),
  });
}

async function main() {
  const args = readArgs(process.argv.slice(2));
  const exercises = loadExercises();
  const attempts = JSON.parse(readFileSync(path.join(ROOT, "lib", "seed", "attempts.json"), "utf8")) as SeedAttempt[];
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const plans = planClass(exercises, attempts, args);

  // Fail once and clearly if the app is not running, instead of once per student.
  const ping = await fetch(`${args.url}/api/ejercicios`);
  if (!ping.ok) throw new Error(`${args.url}/api/ejercicios respondió ${ping.status}`);

  let tutorBudget = args.tutor;
  let tutorAvailable = true;
  const stats = { students: 0, attempts: 0, solved: 0, tutor: 0, errors: 0 };
  const start = Date.now();
  console.log(`Clase simulada: ${plans.length} alumnos contra ${args.url} (velocidad ×${args.speed}, Tutor ≤ ${args.tutor})`);

  async function act(cookie: string, action: Action, name: string) {
    await sleep(action.delayMs);
    if (action.kind === "tutor") {
      if (!tutorAvailable || tutorBudget <= 0) return;
      tutorBudget--;
      const res = await post(`${args.url}/api/tutor`, { exerciseId: action.exerciseId, message: action.message }, cookie);
      if (res.status === 404) {
        tutorAvailable = false;
        console.warn("⚠ /api/tutor aún no existe: se omiten las preguntas al Tutor.");
        return;
      }
      if (!res.ok) throw new Error(`/api/tutor respondió ${res.status}`);
      stats.tutor++;
      console.log(`  💬 ${name} pregunta al Tutor en ${action.exerciseId}`);
      return;
    }
    const exercise = byId.get(action.exerciseId)!;
    const output =
      exercise.type === "predict" ? "" : action.passed ? exercise.expectedOutput : runPython(action.answer);
    const res = await post(
      `${args.url}/api/intento`,
      { exerciseId: action.exerciseId, answer: action.answer, output, passed: action.passed, timedOut: false },
      cookie,
    );
    if (!res.ok) throw new Error(`/api/intento respondió ${res.status}: ${await res.text()}`);
    stats.attempts++;
    if (action.passed) stats.solved++;
    console.log(`  ${action.passed ? "✅" : "❌"} ${name} · ${action.exerciseId}`);
  }

  await Promise.all(
    plans.map(async (plan) => {
      try {
        const res = await post(`${args.url}/api/sesion`, { name: plan.name });
        if (!res.ok) throw new Error(`/api/sesion respondió ${res.status}`);
        const studentId = ((await res.json()) as { studentId: string }).studentId;
        const cookie = `studentId=${studentId}`;
        stats.students++;
        for (const action of plan.actions) await act(cookie, action, plan.name);
      } catch (error) {
        stats.errors++;
        console.error(`✘ ${plan.name}: ${(error as Error).message}`);
      }
    }),
  );

  const seconds = Math.round((Date.now() - start) / 1000);
  console.log(
    `\nHecho en ${seconds} s: ${stats.students} alumnos, ${stats.attempts} intentos (${stats.solved} resueltos), ` +
      `${stats.tutor} mensajes al Tutor, ${stats.errors} errores.`,
  );
  if (stats.errors > 0) process.exitCode = 1;
}

main().catch((error) => {
  if ((error as { cause?: { code?: string } }).cause?.code === "ECONNREFUSED") {
    console.error("✘ No hay servidor en esa URL. Arranca la app con `npm run dev` y vuelve a probar.");
  } else {
    console.error(`✘ ${(error as Error).message}`);
  }
  process.exit(1);
});
