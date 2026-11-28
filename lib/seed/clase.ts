/**
 * Simulated class for the demo. Only uses the public API, never the database.
 *
 *   npm run seed:clase -- --students 20 --speed 1 --url http://localhost:3000
 *
 * Options:
 *   --students N   number of students (default 20), plus the scripted student Hugo Medina
 *   --speed X      speeds up the delays (default 1; with 10 it fills the panel in under a minute)
 *   --url URL      where the app is running (default http://localhost:3000)
 *   --tutor N      maximum calls to the Tutor in the whole run, to save the OpenAI key (default 3; 0 = none).
 *                  The scripted student (Hugo Medina, see GUION in plan.ts) always sends their one message.
 *   --seed N       same seed, same class (default 1)
 *
 * During the demo, on a class already seeded:
 *
 *   npm run seed:clase -- --resolver 3 [--grupo range_includes_end] [--speed 1]
 *
 *   --resolver N   N students of the group (by default the biggest one) solve their pending
 *                  exercises one by one, every 6–12 s (÷ speed): the teacher sees the group shrink.
 *   --grupo ID     typical error of the group to shrink
 *   --codigo X     teacher code, to read the groups (/api/clase/*, #159). By default,
 *                  PROFESOR_CODIGO from the environment or .env.local.
 *
 * The output of each wrong try is computed with the local python3 (as Pyodide would do in
 * the browser). Without python3 the output is sent empty.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { aparienciaDesde } from "../alumnitos/apariencia";
import { correctAnswer, planClass, type Action, type SeedAttempt, type SeedExercise } from "./plan";
import { runPython } from "./python";
import { runScript, UserError } from "../../scripts/errores";
import { MISSING_CODE_HELP, profesorHeaders, scriptProfesorCode } from "../../scripts/profesor";
import { pickToResolve, type ApiCell, type ApiGroup } from "./resolver";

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
    if (!Number.isFinite(value) || value < min) throw new UserError(`${flag} tiene que ser un número ≥ ${min}`);
    return value;
  };
  return {
    students: Math.floor(num("--students", 20, 1)),
    speed: num("--speed", 1, 0.1),
    url: get("--url", "http://localhost:3000").replace(/\/$/, ""),
    tutor: Math.floor(num("--tutor", 3, 0)),
    seed: Math.floor(num("--seed", 1, 0)),
    resolver: argv.includes("--resolver") ? Math.floor(num("--resolver", 3, 1)) : null,
    grupo: argv.includes("--grupo") ? get("--grupo", "") : undefined,
  };
}

function loadExercises(): SeedExercise[] {
  return readdirSync(DATA_DIR)
    .filter((f) => f.endsWith(".json") && f !== "errores.json")
    .map((f) => JSON.parse(readFileSync(path.join(DATA_DIR, f), "utf8")) as SeedExercise);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function post(url: string, body: unknown, cookie?: string, method: "POST" | "PUT" = "POST"): Promise<Response> {
  return fetch(url, {
    method,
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
  if (!ping.ok) throw new UserError(`${args.url}/api/ejercicios respondió ${ping.status}`);

  if (args.resolver !== null) return resolve(args, byId);

  let tutorBudget = args.tutor;
  let tutorAvailable = true;
  const stats = { students: 0, attempts: 0, solved: 0, tutor: 0, errors: 0 };
  const start = Date.now();
  console.log(`Clase simulada: ${plans.length} alumnos contra ${args.url} (velocidad ×${args.speed}, Tutor ≤ ${args.tutor})`);

  // Each simulated student picks an alumnito (#214): varied, and always the same for the same name.
  let alumnitosAvailable = true;
  async function chooseAlumnito(cookie: string, name: string) {
    if (!alumnitosAvailable) return;
    const res = await post(`${args.url}/api/alumno/apariencia`, { appearance: aparienciaDesde(name) }, cookie, "PUT");
    if (res.status === 404) {
      alumnitosAvailable = false;
      console.warn("⚠ /api/alumno/apariencia aún no existe: los alumnos se quedan con su alumnito por defecto.");
      return;
    }
    if (!res.ok) throw new Error(`/api/alumno/apariencia respondió ${res.status}: ${await res.text()}`);
  }

  async function act(cookie: string, action: Action, name: string) {
    await sleep(action.delayMs);
    if (action.kind === "tutor") {
      if (!tutorAvailable || (!action.always && tutorBudget <= 0)) return;
      if (!action.always) tutorBudget--;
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
        await chooseAlumnito(cookie, plan.name);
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
      `${stats.tutor} ${stats.tutor === 1 ? "mensaje" : "mensajes"} al Tutor, ${stats.errors} errores.`,
  );
  if (stats.errors > 0) process.exitCode = 1;
}

/** --resolver: some students of a group solve what they had pending, little by little. */
async function resolve(args: ReturnType<typeof readArgs>, byId: Map<string, SeedExercise>) {
  const headers = profesorHeaders(scriptProfesorCode(process.argv.slice(2)));
  const getJson = async <T>(route: string): Promise<T> => {
    const res = await fetch(`${args.url}${route}`, { headers });
    if (res.status === 401) throw new UserError(`${route}: ${MISSING_CODE_HELP}`);
    if (!res.ok) throw new UserError(`${route} respondió ${res.status}`);
    return (await res.json()) as T;
  };
  const { groups } = await getJson<{ groups: ApiGroup[] }>("/api/clase/grupos");
  const { cells } = await getJson<{ cells: ApiCell[] }>("/api/clase/mapa");
  const plan = pickToResolve(groups, cells, args.resolver ?? 0, args.grupo);
  if (!plan) {
    throw new UserError(
      args.grupo
        ? `No hay ningún grupo ${args.grupo} en el panel.`
        : "El panel no tiene grupos: lanza antes npm run seed:clase (y comprueba que hay clave de OpenAI para los diagnósticos).",
    );
  }
  console.log(`Resolviendo: ${plan.students.length} ${plan.students.length === 1 ? "alumno" : "alumnos"} del grupo «${plan.name}»`);
  for (const student of plan.students) {
    for (const exerciseId of student.exerciseIds) {
      const exercise = byId.get(exerciseId);
      if (!exercise) continue;
      await sleep(Math.round((6_000 + Math.random() * 6_000) / args.speed));
      const res = await post(
        `${args.url}/api/intento`,
        { exerciseId, answer: correctAnswer(exercise), output: exercise.expectedOutput, passed: true, timedOut: false },
        `studentId=${student.id}`,
      );
      if (!res.ok) throw new UserError(`/api/intento respondió ${res.status}: ${await res.text()}`);
      console.log(`  ✅ ${student.name} resuelve ${exerciseId}`);
    }
  }
  console.log("Hecho.");
}

runScript(async () => {
  try {
    await main();
  } catch (error) {
    if ((error as { cause?: { code?: string } }).cause?.code === "ECONNREFUSED") {
      throw new UserError("No hay servidor en esa URL. Arranca la app con `npm run dev` y vuelve a probar.");
    }
    throw error;
  }
});
