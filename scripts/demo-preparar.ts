/**
 * Leaves the demo ready with one command (docs/demo.md, «Antes de empezar», steps 1–4):
 *
 *   npm run demo:preparar [-- --port 3001]
 *
 * 1. Wipes and creates data/demo.db (never touches data/app.db).
 * 2. Leaves the app's own copy of Pyodide in public/ (scripts/pyodide.ts, #157) and says which one
 *    «Arregla el bug» will use; then runs `npm run build` if there is no build or the code is newer.
 * 3. Starts `next start` on that database, in the background (port 3000 by default).
 *    If the port is busy it stops and says so, without killing anything.
 * 4. Checks /api/salud?ia=1. If the AI doesn't answer it warns about plan B and carries on.
 * 5. Runs `seed:clase -- --students 20 --speed 10 --tutor 0` and shows the size of the groups.
 * 6. Families and office hours (#202, scripts/demo-familias.ts): a timetable open at the time of
 *    the demo, two messages to the teacher and a family code for Hugo Medina, and checks
 *    /api/familia/resumen. Not with --clase.
 * 7. Prints the URLs to open. The server stays running: `npm run demo:parar` stops it.
 *
 * For a real class, without simulated students:
 *
 *   npm run demo:preparar -- --clase                # data/clase.db, kept if it already exists
 *   npm run demo:preparar -- --clase --nueva        # from scratch, after typing «s»
 *   npm run demo:preparar -- --clase --nueva --si   # from scratch, without asking
 */
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import type { Salud } from "../app/api/salud/estado";
import type { ApiGroup } from "../lib/seed/resolver";
import {
  classSize,
  formatPidFile,
  groupsSummary,
  isBuildInput,
  isYes,
  needsBuild,
  parseDemoArgs,
  planDatabase,
  pyodideLine,
  saludSummary,
  seedSummary,
  type DbPlan,
} from "./demo-report";
import { liveClassSummary, prepareLiveClass } from "./demo-clase-viva";
import { familiesSummary, prepareFamilies } from "./demo-familias";
import { generateCode } from "../lib/profesor/acceso";
import { portBusy } from "./demo-puerto";
import { runScript, UserError } from "./errores";
import { profesorHeaders, scriptProfesorCode } from "./profesor";
import { ensureLocalPyodide } from "./pyodide";

// `npm run demo:preparar` always runs from the repository root.
const ROOT = process.cwd();
const DATA = path.join(ROOT, "data");
const LOG = path.join(DATA, "demo-server.log");
const PID_FILE = path.join(DATA, "demo-server.pid");
const SEED_ARGS = "--students 20 --speed 10 --tutor 0";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const step = (text: string) => console.log(`\n▸ ${text}`);

/** npm scripts through the shell, so `npm` works the same on Windows. The arguments are fixed. */
function npm(args: string, databaseUrl: string, opts: { quiet?: boolean } = {}): { ok: boolean; output: string } {
  const res = spawnSync(`npm ${args}`, {
    cwd: ROOT,
    shell: true,
    env: { ...process.env, DATABASE_URL: databaseUrl },
    encoding: "utf8",
    stdio: opts.quiet ? "pipe" : "inherit",
  });
  return { ok: res.status === 0, output: `${res.stdout ?? ""}${res.stderr ?? ""}` };
}

function resetDatabase(plan: DbPlan) {
  mkdirSync(DATA, { recursive: true });
  for (const suffix of ["", "-journal", "-wal", "-shm"]) {
    try {
      rmSync(path.join(ROOT, plan.file + suffix), { force: true });
    } catch {
      throw new UserError(`No puedo borrar ${plan.file}: otro proceso la tiene abierta. ¿Hay otra demo arrancada? Párala y vuelve a probar.`);
    }
  }
  const push = npm("run db:push -- --force", plan.databaseUrl, { quiet: true });
  if (!push.ok) throw new UserError(`Falló «npm run db:push»:\n${push.output.trim()}`);
}

/** Keeps the data: without --force, db:push only adds what is new (the schema only grows, see FLUJO). */
function updateDatabase(plan: DbPlan) {
  const push = npm("run db:push", plan.databaseUrl, { quiet: true });
  if (!push.ok) throw new UserError(`Falló «npm run db:push» sobre ${plan.file}. No he borrado nada.\n${push.output.trim()}`);
}

/**
 * Students already in a class database, or `null` if it can't be read. In a child process: on
 * Windows, libsql keeps the file open after `close()`, and then it couldn't be wiped.
 */
function countStudents(plan: DbPlan): number | null {
  const script =
    'const { createClient } = require("@libsql/client");' +
    "const c = createClient({ url: process.env.DATABASE_URL });" +
    'c.execute("select count(*) as n from students").then((r) => process.stdout.write(String(r.rows[0].n)), () => process.exit(1));';
  const res = spawnSync(process.execPath, ["-e", script], {
    cwd: ROOT,
    env: { ...process.env, DATABASE_URL: plan.databaseUrl },
    encoding: "utf8",
  });
  const n = Number(res.stdout);
  return res.status === 0 && res.stdout !== "" && Number.isInteger(n) ? n : null;
}

/** Asks in the terminal (or reads a piped answer: `echo n | npm run …`). `null` if the input closes without one. */
async function ask(question: string): Promise<string | null> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return await new Promise<string | null>((resolve) => {
      rl.once("close", () => resolve(null));
      rl.question(question).then(resolve, () => resolve(null));
    });
  } finally {
    rl.close();
  }
}

function newestInputMtime(): number {
  let newest = 0;
  const walk = (dir: string) => {
    for (const entry of readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
      const rel = dir ? `${dir}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        if (!dir && !["app", "lib", "components", "public"].includes(entry.name)) continue;
        walk(rel);
      } else if (isBuildInput(rel)) {
        newest = Math.max(newest, statSync(path.join(ROOT, rel)).mtimeMs);
      }
    }
  };
  walk("");
  return newest;
}

function buildIfStale(databaseUrl: string) {
  const buildId = path.join(ROOT, ".next", "BUILD_ID");
  const buildMtime = existsSync(buildId) ? statSync(buildId).mtimeMs : null;
  if (!needsBuild(buildMtime, newestInputMtime())) {
    console.log("  La build está al día: no hace falta repetirla.");
    return;
  }
  console.log(buildMtime === null ? "  No hay build: npm run build" : "  El código ha cambiado desde la última build: npm run build");
  if (!npm("run build", databaseUrl).ok) throw new UserError("Falló «npm run build». Arregla el error de arriba y vuelve a probar.");
}

function startServer(port: number, databaseUrl: string): ChildProcess {
  const nextPkg = JSON.parse(readFileSync(path.join(ROOT, "node_modules", "next", "package.json"), "utf8")) as { bin: { next: string } };
  const nextBin = path.join(ROOT, "node_modules", "next", nextPkg.bin.next);
  const log = openSync(LOG, "w");
  const child = spawn(process.execPath, [nextBin, "start", "--port", String(port)], {
    cwd: ROOT,
    env: { ...process.env, DATABASE_URL: databaseUrl },
    detached: true,
    stdio: ["ignore", log, log],
    windowsHide: true,
  });
  closeSync(log);
  child.unref();
  if (child.pid) writeFileSync(PID_FILE, formatPidFile(child.pid, port));
  return child;
}

const logTail = () => (existsSync(LOG) ? readFileSync(LOG, "utf8").trim().split(/\r?\n/).slice(-15).join("\n") : "");

async function waitForServer(base: string, child: ChildProcess) {
  const state: { exited: number | null } = { exited: null };
  child.once("exit", (code) => {
    state.exited = code ?? 1;
  });
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (state.exited !== null) {
      throw new UserError(`next start se ha parado (código ${state.exited}). Últimas líneas de data/demo-server.log:\n${logTail()}`);
    }
    try {
      if ((await fetch(`${base}/api/salud`)).ok) return;
    } catch {
      // not listening yet
    }
    await sleep(500);
  }
  child.kill();
  throw new UserError(`El servidor no ha respondido en 60 s. Últimas líneas de data/demo-server.log:\n${logTail()}`);
}

async function getJson<T>(url: string): Promise<T> {
  // /api/clase/* needs the teacher code (#159); main() leaves it in PROFESOR_CODIGO.
  const res = await fetch(url, { headers: profesorHeaders(process.env.PROFESOR_CODIGO ?? null) });
  if (!res.ok) throw new UserError(`${url} respondió ${res.status}`);
  return (await res.json()) as T;
}

/** Runs the seed with its output hidden, showing only a counter, and returns that output. */
function runSeed(port: number): Promise<{ ok: boolean; output: string }> {
  return new Promise((resolve) => {
    const child = spawn(`npm run seed:clase -- ${SEED_ARGS} --url http://localhost:${port}`, {
      cwd: ROOT,
      shell: true,
      env: process.env,
    });
    let output = "";
    let attempts = 0;
    const onData = (chunk: Buffer) => {
      const text = chunk.toString("utf8");
      output += text;
      attempts += (text.match(/^\s+(✅|❌) /gm) ?? []).length;
      if (process.stdout.isTTY) process.stdout.write(`\r  ${attempts} intentos enviados…`);
    };
    child.stdout.on("data", onData);
    child.stderr.on("data", onData);
    child.once("close", (code) => {
      if (process.stdout.isTTY) process.stdout.write("\r\x1b[K");
      resolve({ ok: code === 0, output });
    });
  });
}

async function main() {
  const start = Date.now();
  const args = parseDemoArgs(process.argv.slice(2));
  const { port } = args;
  // The teacher code (#159): the one in .env.local, or a new one for this server. In the
  // environment, the server, the build and the seed all get the same one.
  process.env.PROFESOR_CODIGO = scriptProfesorCode() ?? generateCode();
  // MODO_DEMO (#285): on by default, so the teacher enters without the code and the families by
  // the student's name. MODO_DEMO=0 npm run demo:preparar tries the codes, as before.
  process.env.MODO_DEMO ??= "1";
  const base = `http://localhost:${port}`;

  // First, before wiping or building anything: if the port is taken, nothing else makes sense.
  if (await portBusy(port)) {
    throw new UserError(
      `El puerto ${port} está ocupado: ya hay algo escuchando en ${base}. No he tocado nada.\n` +
        `  Si es una demo anterior, párala con npm run demo:parar. O usa otro puerto: npm run demo:preparar -- --port ${port + 1}`,
    );
  }

  const plan = planDatabase(args, existsSync(path.join(ROOT, args.clase ? "data/clase.db" : "data/demo.db")));
  if (plan.action === "ask") {
    const students = countStudents(plan);
    const what = students === null ? plan.file : `${plan.file} y sus ${students} ${students === 1 ? "alumno" : "alumnos"}`;
    const answer = await ask(`Vas a borrar ${what}, y no se puede deshacer. Escribe s para seguir: `);
    if (answer === null) {
      throw new UserError("No he recibido ninguna respuesta, así que no he tocado nada. Para borrarla sin preguntar: npm run demo:preparar -- --clase --nueva --si");
    }
    if (!isYes(answer)) {
      console.log(`No he tocado nada: ${plan.file} sigue igual.`);
      return;
    }
  }

  if (!args.clase) {
    step("Base de datos limpia: data/demo.db");
    resetDatabase(plan);
    console.log("  ✅ Creada desde cero (data/app.db no se toca).");
  } else {
    step(`Base de datos de la clase: ${plan.file}`);
    if (plan.action === "keep") {
      updateDatabase(plan);
      console.log("  ✅ Se conserva con todo lo que tenía (solo se añaden tablas o columnas nuevas, si las hay).");
    } else {
      resetDatabase(plan);
      console.log(args.nueva ? "  ✅ Borrada y creada de nuevo (--nueva)." : "  ✅ Creada desde cero: es la primera vez.");
    }
  }

  // Before the server starts: it serves public/ as it is (#157).
  step("Pyodide (para «Arregla el bug»)");
  console.log(`  ${pyodideLine(ensureLocalPyodide(ROOT))}`);

  step("Build de producción");
  buildIfStale(plan.databaseUrl);

  step(`Servidor: next start en el puerto ${port}`);
  if (await portBusy(port)) throw new UserError(`El puerto ${port} se ha ocupado mientras se hacía la build. No he tocado nada.`);
  const server = startServer(port, plan.databaseUrl);
  await waitForServer(base, server);
  console.log(`  ✅ Escuchando en ${base} (PID ${server.pid}, log en data/demo-server.log).`);

  step("Salud (/api/salud?ia=1)");
  const { lines, iaOk } = saludSummary(await getJson<Salud>(`${base}/api/salud?ia=1`));
  for (const line of lines) console.log(`  ${line}`);
  if (!iaOk) {
    console.log(
      plan.seed
        ? "  ⚠ Sigo sin IA: los grupos saldrán vacíos. Para la demo, mira «Plan B» en docs/demo.md."
        : "  ⚠ Sigo sin IA: el Tutor dará las pistas de reserva y no habrá diagnósticos ni grupos.",
    );
  }

  let seedOk = true;
  let familyLine: string | null = null;
  if (plan.seed) {
    step(`Clase simulada: seed:clase -- ${SEED_ARGS} (unos 45 s)`);
    const seed = await runSeed(port);
    seedOk = seed.ok;
    for (const line of seedSummary(seed.output)) console.log(`  ${line}`);
    if (!seed.ok) console.log("  ❌ El seed ha fallado. Puedes repetirlo sin --speed: npm run seed:clase -- --students 20 --tutor 0");

    step("Grupos (/api/clase/grupos)");
    const { groups } = await getJson<{ groups: ApiGroup[] }>(`${base}/api/clase/grupos`);
    for (const line of groupsSummary(groups)) console.log(`  ${line}`);

    // Only in the demo: a real class (--clase) keeps the teacher's own timetable and messages.
    step("Familias y tutorías (#202)");
    try {
      const { lines, ok } = familiesSummary(await prepareFamilies(base, profesorHeaders(process.env.PROFESOR_CODIGO ?? null)), base);
      for (const line of lines.slice(0, -1)) console.log(`  ${line}`);
      familyLine = lines.at(-1) ?? null;
      if (!ok) seedOk = false;
    } catch (error) {
      seedOk = false;
      console.log(`  ❌ ${(error as Error).message}`);
      console.log("  La demo sigue sin la parte de familias: mira «Plan B» en docs/demo.md.");
    }

    // #223: what the new teacher's tools show (only in the demo, like the families).
    step("Ánimo, manos y diario (#218, #219, #216)");
    try {
      const { lines, ok } = liveClassSummary(await prepareLiveClass(base, profesorHeaders(process.env.PROFESOR_CODIGO ?? null)));
      for (const line of lines) console.log(`  ${line}`);
      if (!ok) seedOk = false;
    } catch (error) {
      seedOk = false;
      console.log(`  ❌ ${(error as Error).message}`);
      console.log("  La demo sigue sin ánimo, mano o diario: mira «Plan B» en docs/demo.md.");
    }
  } else {
    step("Alumnos (/api/clase/mapa)");
    const { students } = await getJson<{ students: unknown[] }>(`${base}/api/clase/mapa`);
    console.log(`  ${classSize(students.length)}`);
  }

  const seconds = Math.round((Date.now() - start) / 1000);
  console.log(`\n✔ ${args.clase ? "Clase" : "Demo"} lista en ${seconds} s. El servidor sigue corriendo.`);
  const demo = process.env.MODO_DEMO === "1";
  console.log(`  Profesor: ${base}/profesor   · ${demo ? "modo demo: entra sin código (los scripts usan el " : ""}código de profesor: ${process.env.PROFESOR_CODIGO}${demo ? ")" : ""}`);
  console.log(`  Alumno:   ${base}/alumno   (sin sesión te lleva a la portada para poner un nombre)`);
  if (demo) console.log(`  Familia:  ${base}/familia/entrar   · modo demo: escribid «Hugo»`);
  if (familyLine) console.log(familyLine.replace(/^ {3}/, "  "));
  console.log("  Para pararlo: npm run demo:parar");
  if (!seedOk) process.exitCode = 1;
}

runScript(main);
