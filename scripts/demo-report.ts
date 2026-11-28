/**
 * Pure part of `npm run demo:preparar` (scripts/demo-preparar.ts): reading the options,
 * deciding whether to rebuild and turning /api/salud, /api/clase/grupos and the seed's
 * output into a short summary. No I/O here, so it can be tested.
 */
import type { Salud } from "../app/api/salud/estado";
import type { ApiGroup } from "../lib/seed/resolver";
import { UserError } from "./errores";

export type DemoArgs = {
  port: number;
  /** --clase: a real class (data/clase.db, kept between runs, no simulated students). */
  clase: boolean;
  /** --nueva (with --clase): start the class from scratch, after confirming. */
  nueva: boolean;
  /** --si (with --nueva): don't ask. */
  si: boolean;
};

export function parseDemoArgs(argv: string[]): DemoArgs {
  let port = 3000;
  const i = argv.indexOf("--port");
  if (i >= 0) {
    port = Number(argv[i + 1]);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new UserError("--port tiene que ser un número entre 1 y 65535 (por ejemplo, --port 3001).");
    }
  }
  const clase = argv.includes("--clase");
  const nueva = argv.includes("--nueva");
  const si = argv.includes("--si");
  if (nueva && !clase) throw new UserError("--nueva solo vale con --clase: npm run demo:preparar -- --clase --nueva");
  if (si && !nueva) throw new UserError("--si solo vale con --clase --nueva: sirve para borrar la clase sin preguntar.");
  return { port, clase, nueva, si };
}

export type DbPlan = {
  /** Relative to the repository. */
  file: string;
  databaseUrl: string;
  /** reset: wipe and create · keep: keep the data (only new tables or columns) · ask: reset if the teacher confirms. */
  action: "reset" | "keep" | "ask";
  seed: boolean;
};

/** Which database and what to do with it. A real class is never wiped without --nueva and a confirmation. */
export function planDatabase(args: Pick<DemoArgs, "clase" | "nueva" | "si">, exists: boolean): DbPlan {
  if (!args.clase) return { file: "data/demo.db", databaseUrl: "file:data/demo.db", action: "reset", seed: true };
  const clase = { file: "data/clase.db", databaseUrl: "file:data/clase.db", seed: false };
  if (!exists) return { ...clase, action: "reset" }; // nothing to lose
  if (!args.nueva) return { ...clase, action: "keep" };
  return { ...clase, action: args.si ? "reset" : "ask" };
}

/** «s», «si» or «sí», in any case, confirms. Anything else (Enter included) is a no. */
export function isYes(answer: string): boolean {
  return ["s", "si", "sí"].includes(answer.trim().toLowerCase());
}

/** The closing line of --clase: how many students the class already has. */
export function classSize(n: number): string {
  if (n === 0) return "👥 La clase aún no tiene alumnos: entran en la portada poniendo su nombre.";
  return `👥 La clase ya tiene ${n} ${n === 1 ? "alumno" : "alumnos"}.`;
}

/** Root files whose change means the build is stale. */
const ROOT_INPUTS = new Set(["package.json", "package-lock.json", "next.config.ts", "tsconfig.json"]);
const DIR_INPUTS = ["app/", "lib/", "components/", "public/"];

/** Does a change in this file (path relative to the repo, with `/`) need a new `next build`? Tests don't. */
export function isBuildInput(relPath: string): boolean {
  if (/\.test\.tsx?$/.test(relPath)) return false;
  return ROOT_INPUTS.has(relPath) || DIR_INPUTS.some((dir) => relPath.startsWith(dir));
}

/** Rebuild when there is no build or some input is newer than it. */
export function needsBuild(buildMtimeMs: number | null, newestInputMtimeMs: number): boolean {
  return buildMtimeMs === null || newestInputMtimeMs > buildMtimeMs;
}

const mark = (ok: boolean) => (ok ? "✅" : "❌");

/** ✅/❌ per piece of /api/salud?ia=1. `iaOk` false means: warn about plan B and carry on. */
export function saludSummary(salud: Salud): { lines: string[]; iaOk: boolean } {
  const { db, ejercicios, errores, ia } = salud;
  const iaOk = ia.configurada && ia.responde === true;
  const lines = [
    `${mark(db === "ok")} Base de datos${db === "ok" ? "" : `: ${db}`}`,
    `${mark(typeof ejercicios === "number" && ejercicios > 0)} Ejercicios: ${ejercicios}`,
    `${mark(typeof errores === "number" && errores > 0)} Errores típicos: ${errores}`,
  ];
  if (!ia.configurada) {
    lines.push("❌ IA: sin configurar. Pon OPENAI_API_KEY y OPENAI_MODEL en .env.local.");
  } else if (iaOk) {
    lines.push(`✅ IA: ${ia.modelo} responde en ${ia.ms} ms (esfuerzo ${ia.esfuerzo})`);
  } else {
    lines.push(`❌ IA: ${ia.modelo} no responde${ia.ms === undefined ? "" : ` (${ia.ms} ms)`}. ${ia.pista ?? ""}`.trimEnd());
  }
  return { lines, iaOk };
}

/** Group sizes, biggest first: «4 grupos: 6 · 4 · 3 · 3» and one line per group. */
export function groupsSummary(groups: ApiGroup[]): string[] {
  if (groups.length === 0) {
    return ["❌ Sin grupos: la IA no ha diagnosticado ningún intento (mira la línea de la IA de arriba)."];
  }
  const sorted = [...groups].sort((a, b) => b.students.length - a.students.length);
  const sizes = sorted.map((g) => g.students.length).join(" · ");
  return [
    `✅ ${groups.length} ${groups.length === 1 ? "grupo" : "grupos"}: ${sizes}`,
    ...sorted.map((g) => `   ${g.students.length} · ${g.name}`),
  ];
}

/** From the seed's output, only what matters: its closing line and the errors or warnings. */
export function seedSummary(output: string): string[] {
  const lines = output.split(/\r?\n/).map((l) => l.trim());
  const problems = lines.filter((l) => l.startsWith("✘") || l.startsWith("⚠"));
  const done = lines.find((l) => l.startsWith("Hecho en"));
  return [...(done ? [done] : []), ...problems];
}

// ── npm run demo:parar (scripts/demo-parar.ts) ─────────────────────────────────────────────

export type PidFile = { pid: number; port: number | null };

/** data/demo-server.pid: the first line is the PID alone (as docs/demo.md says), then `port=N`. */
export function formatPidFile(pid: number, port: number): string {
  return `${pid}\nport=${port}\n`;
}

/** `null` if the first line isn't a PID. `port` is `null` in files written before #109 (PID only). */
export function parsePidFile(text: string): PidFile | null {
  const [first = "", ...rest] = text.split(/\r?\n/).map((l) => l.trim());
  const pid = Number(first);
  if (!/^\d+$/.test(first) || pid <= 0) return null;
  const port = Number(rest.find((l) => l.startsWith("port="))?.slice("port=".length));
  return { pid, port: Number.isInteger(port) && port >= 1 && port <= 65535 ? port : null };
}

/**
 * PIDs listening on `port`, from `netstat -ano` (Windows). It doesn't look at the state column,
 * which is translated («LISTENING», «ESCUCHANDO»…): a listening socket has a remote address ending in `:0`.
 */
export function listenersFromNetstat(output: string, port: number): number[] {
  const pids = new Set<number>();
  for (const line of output.split(/\r?\n/)) {
    const cols = line.trim().split(/\s+/);
    if (cols.length < 5 || cols[0].toUpperCase() !== "TCP") continue;
    const pid = Number(cols[cols.length - 1]);
    if (cols[1].endsWith(`:${port}`) && /:0$/.test(cols[2]) && Number.isInteger(pid) && pid > 0) pids.add(pid);
  }
  return [...pids];
}

/** PIDs from `lsof -t` (macOS, Linux): one per line. */
export function listenersFromLsof(output: string): number[] {
  return [...new Set(output.split(/\s+/).filter((l) => /^\d+$/.test(l)).map(Number))];
}

/** PIDs from `ss -ltnp` (Linux without lsof): `users:(("node",pid=1234,fd=20))`. */
export function listenersFromSs(output: string): number[] {
  return [...new Set([...output.matchAll(/pid=(\d+)/g)].map((m) => Number(m[1])))];
}

export type StopCheck =
  | { kind: "no-file" }
  | { kind: "invalid-file" }
  /** `listeners` = PIDs listening on the saved port; `null` if they couldn't be found out. */
  | { kind: "checked"; pidFile: PidFile; alive: boolean; listeners: number[] | null };

export type StopPlan = { kill: boolean; removePidFile: boolean; exitCode: 0 | 1; message: string };

/** Only kills the saved PID if it's alive and it is the one listening on the saved port. */
export function planStop(check: StopCheck): StopPlan {
  if (check.kind === "no-file") {
    return { kill: false, removePidFile: false, exitCode: 0, message: "No hay ninguna demo en marcha (no existe data/demo-server.pid)." };
  }
  if (check.kind === "invalid-file") {
    return {
      kill: false,
      removePidFile: true,
      exitCode: 0,
      message: "data/demo-server.pid no tiene un PID válido: no paro nada y lo borro.",
    };
  }
  const { pidFile, alive, listeners } = check;
  const { pid, port } = pidFile;
  if (!alive) {
    return {
      kill: false,
      removePidFile: true,
      exitCode: 0,
      message: `No hay ninguna demo en marcha: el proceso ${pid} ya no existe. Borro el .pid viejo.`,
    };
  }
  if (port === null) {
    return {
      kill: false,
      removePidFile: false,
      exitCode: 1,
      message:
        `El .pid no dice en qué puerto escucha la demo (lo escribió una versión anterior de demo:preparar), ` +
        `así que no puedo comprobar que el proceso ${pid} sea la demo y no lo paro. Si lo es, ciérralo a mano.`,
    };
  }
  if (listeners === null) {
    return {
      kill: false,
      removePidFile: false,
      exitCode: 1,
      message: `No he podido ver qué proceso escucha en el puerto ${port} (no encuentro netstat, lsof ni ss), así que no paro el proceso ${pid}.`,
    };
  }
  if (!listeners.includes(pid)) {
    const others = listeners.length > 0 ? `ahí escucha el proceso ${listeners.join(", ")}, que tampoco toco` : "no escucha nadie";
    return {
      kill: false,
      removePidFile: true,
      exitCode: 0,
      message:
        `El proceso ${pid} existe, pero no es la demo: no escucha en el puerto ${port} (${others}). ` +
        "La demo ya se paró y otro programa ha reutilizado su PID. No mato nada y borro el .pid viejo.",
    };
  }
  return { kill: true, removePidFile: true, exitCode: 0, message: `Paro la demo: proceso ${pid}, en el puerto ${port}.` };
}

// ── Pyodide in local (#157) ─────────────────────────────────────────────────────────────

/** What scripts/pyodide.ts left: the app's own copy, or why the CDN will be used. */
export type LocalPyodide = { ok: true; dir: string; bytes: number; copied: number } | { ok: false; reason: string };

/** One line for demo:preparar and pyodide:local: which Pyodide «Arregla el bug» will use. */
export function pyodideLine(status: LocalPyodide): string {
  if (!status.ok) return `⚠ Pyodide se cargará de internet (jsDelivr): ${status.reason}. Sin red, «Arregla el bug» no funcionará.`;
  const mb = (status.bytes / 1_000_000).toFixed(1).replace(".", ",");
  const copied = status.copied === 0 ? "ya estaba" : `${status.copied} ${status.copied === 1 ? "archivo copiado" : "archivos copiados"}`;
  return `✅ Pyodide en local: ${status.dir} (${mb} MB, ${copied}). «Arregla el bug» funciona sin internet.`;
}
