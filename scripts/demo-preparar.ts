/**
 * Leaves the demo ready with one command (docs/demo.md, «Antes de empezar», steps 1–4):
 *
 *   npm run demo:preparar [-- --port 3001]
 *
 * 1. Wipes and creates data/demo.db (never touches data/app.db).
 * 2. Runs `npm run build` if there is no build or the code is newer.
 * 3. Starts `next start` on that database, in the background (port 3000 by default).
 *    If the port is busy it stops and says so, without killing anything.
 * 4. Checks /api/salud?ia=1. If the AI doesn't answer it warns about plan B and carries on.
 * 5. Runs `seed:clase -- --students 20 --speed 10 --tutor 0` and shows the size of the groups.
 * 6. Prints the URLs to open and how to stop the server, which stays running.
 */
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import net from "node:net";
import path from "node:path";
import type { Salud } from "../app/api/salud/estado";
import type { ApiGroup } from "../lib/seed/resolver";
import { groupsSummary, isBuildInput, needsBuild, parseDemoArgs, saludSummary, seedSummary, stopCommand } from "./demo-report";

// `npm run demo:preparar` always runs from the repository root.
const ROOT = process.cwd();
const DATA = path.join(ROOT, "data");
const DB_FILE = path.join(DATA, "demo.db");
const DATABASE_URL = "file:data/demo.db";
const LOG = path.join(DATA, "demo-server.log");
const PID_FILE = path.join(DATA, "demo-server.pid");
const SEED_ARGS = "--students 20 --speed 10 --tutor 0";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const step = (text: string) => console.log(`\n▸ ${text}`);

class DemoError extends Error {}

/** Busy if something answers on localhost:port or the port can't be bound. Never touches that process. */
async function portBusy(port: number): Promise<boolean> {
  const answers = await new Promise<boolean>((resolve) => {
    const socket = net.connect({ port, host: "localhost" });
    socket.setTimeout(1_000);
    const done = (busy: boolean) => {
      socket.destroy();
      resolve(busy);
    };
    socket.once("connect", () => done(true));
    socket.once("timeout", () => done(false));
    socket.once("error", () => done(false));
  });
  if (answers) return true;
  return new Promise<boolean>((resolve) => {
    const server = net.createServer();
    server.once("error", () => resolve(true));
    server.listen(port, () => server.close(() => resolve(false)));
  });
}

/** npm scripts through the shell, so `npm` works the same on Windows. The arguments are fixed. */
function npm(args: string, opts: { quiet?: boolean } = {}): { ok: boolean; output: string } {
  const res = spawnSync(`npm ${args}`, {
    cwd: ROOT,
    shell: true,
    env: { ...process.env, DATABASE_URL },
    encoding: "utf8",
    stdio: opts.quiet ? "pipe" : "inherit",
  });
  return { ok: res.status === 0, output: `${res.stdout ?? ""}${res.stderr ?? ""}` };
}

function resetDatabase() {
  mkdirSync(DATA, { recursive: true });
  for (const suffix of ["", "-journal", "-wal", "-shm"]) {
    try {
      rmSync(DB_FILE + suffix, { force: true });
    } catch {
      throw new DemoError("No puedo borrar data/demo.db: otro proceso la tiene abierta. ¿Hay otra demo arrancada? Párala y vuelve a probar.");
    }
  }
  const push = npm("run db:push -- --force", { quiet: true });
  if (!push.ok) throw new DemoError(`Falló «npm run db:push»:\n${push.output.trim()}`);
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

function buildIfStale() {
  const buildId = path.join(ROOT, ".next", "BUILD_ID");
  const buildMtime = existsSync(buildId) ? statSync(buildId).mtimeMs : null;
  if (!needsBuild(buildMtime, newestInputMtime())) {
    console.log("  La build está al día: no hace falta repetirla.");
    return;
  }
  console.log(buildMtime === null ? "  No hay build: npm run build" : "  El código ha cambiado desde la última build: npm run build");
  if (!npm("run build").ok) throw new DemoError("Falló «npm run build». Arregla el error de arriba y vuelve a probar.");
}

function startServer(port: number): ChildProcess {
  const nextPkg = JSON.parse(readFileSync(path.join(ROOT, "node_modules", "next", "package.json"), "utf8")) as { bin: { next: string } };
  const nextBin = path.join(ROOT, "node_modules", "next", nextPkg.bin.next);
  const log = openSync(LOG, "w");
  const child = spawn(process.execPath, [nextBin, "start", "--port", String(port)], {
    cwd: ROOT,
    env: { ...process.env, DATABASE_URL },
    detached: true,
    stdio: ["ignore", log, log],
    windowsHide: true,
  });
  closeSync(log);
  child.unref();
  if (child.pid) writeFileSync(PID_FILE, `${child.pid}\n`);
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
      throw new DemoError(`next start se ha parado (código ${state.exited}). Últimas líneas de data/demo-server.log:\n${logTail()}`);
    }
    try {
      if ((await fetch(`${base}/api/salud`)).ok) return;
    } catch {
      // not listening yet
    }
    await sleep(500);
  }
  child.kill();
  throw new DemoError(`El servidor no ha respondido en 60 s. Últimas líneas de data/demo-server.log:\n${logTail()}`);
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new DemoError(`${url} respondió ${res.status}`);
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
  const { port } = parseDemoArgs(process.argv.slice(2));
  const base = `http://localhost:${port}`;

  // First, before wiping or building anything: if the port is taken, nothing else makes sense.
  if (await portBusy(port)) {
    throw new DemoError(
      `El puerto ${port} está ocupado: ya hay algo escuchando en ${base}. No he tocado nada.\n` +
        `  Si es una demo anterior, párala (su PID está en data/demo-server.pid). O usa otro puerto: npm run demo:preparar -- --port ${port + 1}`,
    );
  }

  step("Base de datos limpia: data/demo.db");
  resetDatabase();
  console.log("  ✅ Creada desde cero (data/app.db no se toca).");

  step("Build de producción");
  buildIfStale();

  step(`Servidor: next start en el puerto ${port}`);
  if (await portBusy(port)) throw new DemoError(`El puerto ${port} se ha ocupado mientras se hacía la build. No he tocado nada.`);
  const server = startServer(port);
  await waitForServer(base, server);
  console.log(`  ✅ Escuchando en ${base} (PID ${server.pid}, log en data/demo-server.log).`);

  step("Salud (/api/salud?ia=1)");
  const { lines, iaOk } = saludSummary(await getJson<Salud>(`${base}/api/salud?ia=1`));
  for (const line of lines) console.log(`  ${line}`);
  if (!iaOk) {
    console.log("  ⚠ Sigo sin IA: los grupos saldrán vacíos. Para la demo, mira «Plan B» en docs/demo.md.");
  }

  step(`Clase simulada: seed:clase -- ${SEED_ARGS} (unos 45 s)`);
  const seed = await runSeed(port);
  for (const line of seedSummary(seed.output)) console.log(`  ${line}`);
  if (!seed.ok) console.log("  ❌ El seed ha fallado. Puedes repetirlo sin --speed: npm run seed:clase -- --students 20 --tutor 0");

  step("Grupos (/api/clase/grupos)");
  const { groups } = await getJson<{ groups: ApiGroup[] }>(`${base}/api/clase/grupos`);
  for (const line of groupsSummary(groups)) console.log(`  ${line}`);

  const seconds = Math.round((Date.now() - start) / 1000);
  console.log(`\n✔ Demo lista en ${seconds} s. El servidor sigue corriendo.`);
  console.log(`  Profesor: ${base}/profesor`);
  console.log(`  Alumno:   ${base}/alumno   (sin sesión te lleva a la portada para poner un nombre)`);
  console.log(`  Para pararlo: ${stopCommand(server.pid ?? 0, process.platform)}`);
  if (!seed.ok) process.exitCode = 1;
}

main().catch((error) => {
  console.error(`\n✘ ${error instanceof DemoError ? error.message : (error as Error).stack}`);
  process.exit(1);
});
