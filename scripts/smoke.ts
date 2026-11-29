/**
 * Smoke test against the compiled app, already running (#181). Catches what the tests can't see,
 * because they call the route handlers without a server: proxy.ts, the fonts, public/pyodide,
 * a missing environment variable or a page that breaks when it renders.
 *
 *   npm run smoke -- --url http://localhost:3000 [--codigo 424242] [--sin-ia] [--si]
 *
 * --codigo: teacher code for /api/clase/* (by default PROFESOR_CODIGO from the environment or .env.local).
 *           Against scripts/demo-preparar.ts, pass the one it prints: --codigo <the one after «código de profesor:»>.
 * --sin-ia: the server has no OpenAI key (the CI): /api/salud must say so and the Tutor must
 *           answer with a fallback hint. Without it, it works with or without the AI.
 * --si:     run even if the class already has students. The smoke adds a student «Smoke HH:MM:SS»
 *           with a failed attempt, so by default it refuses: it would show up in the demo's map.
 *
 * It only uses the public API, and reads the expected exercises and the solution of
 * «Los escalones del tobogán» from lib/exercises/data, to check they never reach the student.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { PYODIDE_LOCAL_PATH } from "../lib/pyodide/protocol";
import { runScript, UserError } from "./errores";
import { MISSING_CODE_HELP, profesorHeaders, scriptProfesorCode } from "./profesor";
import { formatResult, smokeSummary, type SmokeResult } from "./smoke-report";

const EXERCISE = "contar-hasta-5";
const DATA = path.join("lib", "exercises", "data");

// Hints in ca / es / en since #276; the app reads them in Spanish by default.
// Since #357, the solution too (one string still works).
type FixExercise = { id: string; solution: string | Record<"ca" | "es" | "en", string>; hints: Record<"ca" | "es" | "en", string>[] };

function readArgs(argv: string[]) {
  const i = argv.indexOf("--url");
  const url = (i >= 0 ? argv[i + 1] ?? "" : "http://localhost:3000").replace(/\/$/, "");
  if (!/^https?:\/\/.+/.test(url)) throw new UserError("--url tiene que empezar por http:// (por ejemplo, --url http://localhost:3000).");
  return { url, code: scriptProfesorCode(argv), noAi: argv.includes("--sin-ia"), force: argv.includes("--si") };
}

class CheckFailed extends Error {}
const expect = (ok: boolean, message: string) => {
  if (!ok) throw new CheckFailed(message);
};

async function main() {
  const { url, code, noAi, force } = readArgs(process.argv.slice(2));
  const exerciseFiles = readdirSync(DATA).filter((f) => f.endsWith(".json") && f !== "errores.json");
  const exercise = JSON.parse(readFileSync(path.join(DATA, `${EXERCISE}.json`), "utf8")) as FixExercise;
  // The corrected line in every language: none may reach the student.
  const solutionLines = (typeof exercise.solution === "string" ? [exercise.solution] : Object.values(exercise.solution)).map(
    (solution) => solution.split("\n").find((l) => l.trim()) ?? solution,
  );
  const teacher = profesorHeaders(code);

  // Fail once and clearly if there is no server, instead of once per check.
  try {
    await fetch(`${url}/api/salud`);
  } catch {
    throw new UserError(`No hay servidor en ${url}. Arranca la app (npm run build y npm start) y vuelve a probar.`);
  }

  // The smoke leaves a student «Smoke …» with a failed attempt (R1-1 of #182): never in a class
  // with students (the demo's, or a real one) unless asked to. The CI's database is empty.
  if (!force) {
    const res = await fetch(`${url}/api/clase/mapa`, { headers: teacher });
    if (res.status === 401) throw new UserError(`No puedo ver si la clase ya tiene alumnos. ${MISSING_CODE_HELP}`);
    const students = res.ok ? ((await res.json()) as { students?: unknown[] }).students?.length ?? 0 : 0;
    if (students > 0) {
      throw new UserError(
        `El servidor ya tiene ${students} ${students === 1 ? "alumno" : "alumnos"}: el smoke añadiría a «Smoke …» a la clase. ` +
          "Úsalo con una base de datos vacía (como en la CI) o pasa --si.",
      );
    }
  }

  const results: SmokeResult[] = [];
  async function check(name: string, run: () => Promise<string | void>) {
    try {
      const detail = await run();
      results.push({ name, status: "ok", detail: detail ?? "" });
    } catch (error) {
      const message = error instanceof CheckFailed ? error.message : `error inesperado: ${(error as Error).message}`;
      results.push({ name, status: "fallo", detail: message });
    }
    console.log(formatResult(results.at(-1)!));
  }
  const get = (route: string, init: RequestInit = {}) => fetch(`${url}${route}`, { redirect: "manual", ...init });
  const post = (route: string, body: unknown, cookie?: string) =>
    get(route, { method: "POST", headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body) });

  console.log(`Smoke contra ${url}${noAi ? " (sin IA)" : ""}\n`);

  for (const page of ["/", "/alumno"]) {
    await check(`GET ${page}`, async () => {
      const res = await get(page);
      expect(res.status === 200, `respondió ${res.status}`);
      return "200";
    });
  }
  // MODO_DEMO (#285): the teacher's door doesn't ask for the code, it gives the cookie and goes
  // to the panel. Without it, the door is a page and the panel sends you to it.
  const door = await get("/profesor/entrar");
  const demo = [307, 308].includes(door.status) && (door.headers.get("set-cookie") ?? "").includes("profesor=");
  if (demo) {
    await check("GET /profesor/entrar (MODO_DEMO) → cookie del docente y al panel, sin código", async () => {
      const location = door.headers.get("location") ?? "";
      expect(new URL(location, url).pathname === "/profesor", `lleva a ${location}`);
      return `${door.status} · modo demo`;
    });
    // Since #388 the families come in with the link the teacher makes (the code), never by name.
    await check("GET /familia/entrar (MODO_DEMO) → pide el código de familia", async () => {
      const res = await get("/familia/entrar");
      expect(res.status === 200, `respondió ${res.status}`);
      expect((await res.text()).includes('id="codigo-familia"'), "no está el campo del código");
      return "200";
    });
  } else {
    await check("GET /profesor/entrar", async () => {
      expect(door.status === 200, `respondió ${door.status}`);
      return "200";
    });
    await check("GET /profesor sin código → a /profesor/entrar", async () => {
      const res = await get("/profesor");
      const location = res.headers.get("location") ?? "";
      expect([307, 308].includes(res.status) && new URL(location, url).pathname === "/profesor/entrar", `respondió ${res.status} ${location}`);
      return `${res.status}`;
    });
  }
  await check("GET /api/clase/mapa sin código → 401", async () => {
    const res = await get("/api/clase/mapa");
    expect(res.status === 401, `respondió ${res.status}: la API del profesor está abierta`);
    return "401";
  });
  await check("GET /api/clase/mapa con x-profesor-codigo → 200", async () => {
    expect(code !== null, "no tengo el código de profesor: pásalo con --codigo o ponlo en PROFESOR_CODIGO");
    const res = await get("/api/clase/mapa", { headers: teacher });
    expect(res.status !== 401, `respondió 401. ${MISSING_CODE_HELP}`);
    expect(res.status === 200, `respondió ${res.status}`);
    return "200";
  });

  await check(`GET /api/salud${noAi ? " → sin IA y la base de datos bien" : ""}`, async () => {
    const res = await get("/api/salud");
    expect(res.status === 200, `respondió ${res.status}`);
    const salud = (await res.json()) as { db: string; ia: { configurada: boolean } };
    expect(salud.db === "ok", `db: ${salud.db}`);
    if (noAi) expect(salud.ia.configurada === false, "dice que hay IA configurada, y con --sin-ia no debería");
    return `db ok · IA ${salud.ia.configurada ? "configurada" : "sin configurar"}`;
  });

  let cookie = "";
  const name = `Smoke ${new Date().toISOString().slice(11, 19)}`;
  await check("POST /api/sesion → cookie studentId", async () => {
    const res = await post("/api/sesion", { name });
    expect(res.status === 200, `respondió ${res.status}`);
    const { studentId } = (await res.json()) as { studentId: string };
    expect(res.headers.get("set-cookie")?.includes(`studentId=${studentId}`) ?? false, "no ha puesto la cookie studentId");
    cookie = `studentId=${studentId}`;
    return name;
  });
  await check(`GET /api/ejercicios → ${exerciseFiles.length} ejercicios, sin solution ni hints`, async () => {
    const res = await get("/api/ejercicios");
    expect(res.status === 200, `respondió ${res.status}`);
    const text = await res.text();
    const { exercises } = JSON.parse(text) as { exercises: unknown[] };
    expect(exercises.length === exerciseFiles.length, `hay ${exercises.length} y en lib/exercises/data hay ${exerciseFiles.length}`);
    for (const secret of ['"solution"', '"hints"', ...solutionLines]) expect(!text.includes(secret), `lleva ${secret} al navegador`);
    return `${exercises.length}`;
  });
  await check("POST /api/intento fallido → se guarda y el alumno sale en el mapa", async () => {
    expect(cookie !== "", "no hay sesión (falló POST /api/sesion)");
    const res = await post("/api/intento", { exerciseId: EXERCISE, answer: "for i in range(1, 5):\n    print(i)\n", output: "1\n2\n3\n4\n", passed: false, timedOut: false }, cookie);
    expect(res.status === 200, `respondió ${res.status}`);
    const body = (await res.json()) as { attemptId: number; passed: boolean };
    expect(typeof body.attemptId === "number" && body.passed === false, `respondió ${JSON.stringify(body)}`);
    // Without the teacher code the map answers 401: say that, not «the student isn't in the map» (R1-2).
    const mapRes = await get("/api/clase/mapa", { headers: teacher });
    expect(mapRes.status !== 401, `el intento se ha guardado, pero no puedo leer el mapa. ${MISSING_CODE_HELP}`);
    expect(mapRes.status === 200, `/api/clase/mapa respondió ${mapRes.status}`);
    const mapa = (await mapRes.json()) as {
      students: { id: string; name: string }[];
      cells: { studentId: string; exerciseId: string; attempts: number }[];
    };
    const student = mapa.students?.find((s) => s.name === name);
    expect(student !== undefined, "el alumno no sale en /api/clase/mapa");
    const cell = mapa.cells.find((c) => c.studentId === student!.id && c.exerciseId === EXERCISE);
    expect((cell?.attempts ?? 0) >= 1, "su intento no cuenta en el mapa");
    return `intento ${body.attemptId}`;
  });
  await check(`POST /api/tutor${noAi ? " sin IA → pista de reserva" : ""}, sin la solución`, async () => {
    const res = await post("/api/tutor", { exerciseId: EXERCISE, message: "No sé por qué no llega al 5" }, cookie);
    expect(res.status === 200, `respondió ${res.status}`);
    const { reply } = (await res.json()) as { reply: string };
    expect(!solutionLines.some((line) => reply.includes(line)),"el Tutor ha dado la línea corregida");
    if (noAi) expect(exercise.hints.some((hint) => Object.values(hint).includes(reply)), `sin IA tendría que ser una pista de reserva y dijo: «${reply.slice(0, 80)}»`);
    return noAi ? "pista de reserva" : `«${reply.slice(0, 60)}${reply.length > 60 ? "…" : ""}»`;
  });

  const wasm = `${PYODIDE_LOCAL_PATH}pyodide.asm.wasm`;
  if (existsSync(path.join("public", wasm))) {
    await check(`GET ${wasm} → application/wasm`, async () => {
      const res = await get(wasm);
      expect(res.status === 200, `respondió ${res.status}`);
      const type = res.headers.get("content-type") ?? "";
      expect(type.startsWith("application/wasm"), `content-type: ${type}`);
      await res.arrayBuffer();
      return "200";
    });
  } else {
    results.push({ name: `GET ${wasm}`, status: "omitido", detail: "no hay copia local (npm run pyodide:local)" });
    console.log(formatResult(results.at(-1)!));
  }

  const { failed, line } = smokeSummary(results);
  console.log(`\n${line}`);
  if (failed > 0) throw new UserError(`El smoke ha fallado en ${failed} ${failed === 1 ? "comprobación" : "comprobaciones"}.`);
}

runScript(main);
