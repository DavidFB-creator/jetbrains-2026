/**
 * Load test: N students press «Comprobar» at the same time, then write to the Tutor at the
 * same time, against a server that is already running. Uses only the public API.
 *
 *   npm run carga -- --url http://localhost:3088                     # 25 students
 *   npm run carga -- --url http://localhost:3088 --alumnos 10,25,40 --log data/carga-server.log --informe
 *
 * --log: the server's log (its stdout and stderr), to classify the errors only it sees
 *        (429 from OpenAI, SQLITE_BUSY, timeouts of the Diagnosticador). Without it, only
 *        what the client sees.
 * --informe: writes docs/carga.md.
 * --codigo X: teacher code for the student files (/api/clase/*, #159). By default,
 *        PROFESOR_CODIGO from the environment or .env.local.
 *
 * It calls OpenAI through the server: about 3 calls per student (diagnosis, Tutor and its
 * re-diagnosis). Never run it against the demo that is on: start a server with its own port
 * and database, for example:
 *   DATABASE_URL=file:data/carga.db npm run db:push -- --force
 *   DATABASE_URL=file:data/carga.db npx next start -p 3088 > data/carga-server.log 2>&1
 */
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { latency, parseCargaArgs, renderCargaReport, serverErrors, type CargaRun, type Sample } from "./carga-report";
import { runScript, UserError } from "./errores";
import { MISSING_CODE_HELP, profesorHeaders, scriptProfesorCode } from "./profesor";

/** The teacher code header (#159), for the student files: set by main(). */
let teacher: Record<string, string> = {};

const EXERCISE = "contar-hasta-5";
const WRONG = { answer: "for i in range(1, 5):\n    print(i)\n", output: "1\n2\n3\n4\n" };
const OUT = path.join("docs", "carga.md");
/** The Tutor re-diagnoses in the background (up to 8 s): wait for it before reading the log. */
const SETTLE_MS = 10_000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const fileSize = (file: string) => (existsSync(file) ? statSync(file).size : 0);

/** One request, timed. Never throws: a request without an answer is a sample with status null. */
async function timed(url: string, init: RequestInit): Promise<{ sample: Sample; body: unknown }> {
  const start = performance.now();
  try {
    const res = await fetch(url, { ...init, signal: AbortSignal.timeout(60_000) });
    const body = await res.json().catch(() => null);
    return { sample: { ms: Math.round(performance.now() - start), status: res.status }, body };
  } catch (error) {
    const e = error as Error & { cause?: { code?: string } };
    return { sample: { ms: Math.round(performance.now() - start), status: null, error: `${e.name}: ${e.message} ${e.cause?.code ?? ""}` }, body: null };
  }
}

const post = (body: unknown, cookie?: string): RequestInit => ({
  method: "POST",
  headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
  body: JSON.stringify(body),
});

async function round(base: string, n: number, log: string | null): Promise<CargaRun> {
  const offset = log ? fileSize(log) : 0;
  const tag = `${n}·${new Date().toISOString().slice(11, 19)}`;

  const created = await Promise.all(
    Array.from({ length: n }, async (_, i) => {
      const res = await fetch(`${base}/api/sesion`, post({ name: `Carga ${tag} · ${i + 1}` }));
      if (!res.ok) throw new UserError(`POST /api/sesion respondió ${res.status}: no puedo crear los alumnos.`);
      return ((await res.json()) as { studentId: string }).studentId;
    }),
  );

  // Everyone presses «Comprobar» at the same time.
  const intento = await Promise.all(
    created.map((id) => timed(`${base}/api/intento`, post({ exerciseId: EXERCISE, ...WRONG, passed: false, timedOut: false }, `studentId=${id}`))),
  );

  // POST /api/intento waits for the diagnosis: whoever has none now, lost it.
  const files = await Promise.all(
    created.map(async (id) => {
      // The student file is the teacher's (#159): without the code, «sin diagnóstico» would be a lie.
      const res = await fetch(`${base}/api/clase/alumno/${id}`, { headers: teacher });
      if (res.status === 401) throw new UserError(`/api/clase/alumno: ${MISSING_CODE_HELP}`);
      const file = (await res.json()) as { exercises?: { id: string; diagnoses: unknown[] }[] };
      return file.exercises?.find((e) => e.id === EXERCISE)?.diagnoses.length ?? 0;
    }),
  );

  // And then everyone writes to the Tutor at the same time.
  const tutor = await Promise.all(
    created.map((id) => timed(`${base}/api/tutor`, post({ exerciseId: EXERCISE, message: "No entiendo por qué no llega al 5" }, `studentId=${id}`))),
  );

  let server = null;
  if (log) {
    await sleep(SETTLE_MS);
    const text = readFileSync(log, "utf8");
    server = serverErrors(text.slice(offset));
  }
  return { n, intento: intento.map((r) => r.sample), tutor: tutor.map((r) => r.sample), withoutDiagnosis: files.filter((d) => d === 0).length, server };
}

async function main() {
  const args = parseCargaArgs(process.argv.slice(2));
  teacher = profesorHeaders(scriptProfesorCode(process.argv.slice(2)));
  if (args.log && !existsSync(args.log)) throw new UserError(`No existe el log ${args.log}. Pasa el fichero donde escribe el servidor, o quita --log.`);

  let salud: { ia?: { configurada?: boolean; modelo?: string | null; esfuerzo?: string | null } };
  try {
    const res = await fetch(`${args.url}/api/salud`);
    if (!res.ok) throw new UserError(`${args.url}/api/salud respondió ${res.status}.`);
    salud = await res.json();
  } catch (error) {
    if (error instanceof UserError) throw error;
    throw new UserError(`No hay servidor en ${args.url}. Arranca uno con su propio puerto y base de datos (mira la cabecera de scripts/carga.ts) y vuelve a probar.`);
  }
  if (!salud.ia?.configurada) throw new UserError("El servidor no tiene la IA configurada: así no se mide la carga de verdad.");

  const runs: CargaRun[] = [];
  for (const n of args.sizes) {
    console.log(`\n▸ ${n} alumnos a la vez contra ${args.url}…`);
    const run = await round(args.url, n, args.log);
    const i = latency(run.intento);
    const t = latency(run.tutor);
    console.log(`  «Comprobar»: p50 ${i.p50} ms · p95 ${i.p95} ms · máx ${i.max} ms · ${i.over8} de más de 8 s · ${run.withoutDiagnosis} sin diagnóstico`);
    console.log(`  Tutor:       p50 ${t.p50} ms · p95 ${t.p95} ms · máx ${t.max} ms · ${t.over8} de más de 8 s`);
    if (run.server) {
      const s = run.server;
      console.log(`  Errores en el servidor: Diagnosticador ${JSON.stringify(s.diagnosticador)} · Tutor ${JSON.stringify(s.tutor)} · rutas ${JSON.stringify(s.rutas)}`);
    }
    runs.push(run);
  }

  if (args.informe) {
    const report = renderCargaReport(runs, {
      date: new Date().toISOString().slice(0, 10),
      model: salud.ia.modelo ?? "?",
      effort: salud.ia.esfuerzo ?? "?",
      url: args.url,
    });
    mkdirSync(path.dirname(OUT), { recursive: true });
    writeFileSync(OUT, report);
    console.log(`\nInforme guardado en ${OUT}`);
  }
}

runScript(main);
