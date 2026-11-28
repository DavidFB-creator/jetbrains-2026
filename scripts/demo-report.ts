/**
 * Pure part of `npm run demo:preparar` (scripts/demo-preparar.ts): reading the options,
 * deciding whether to rebuild and turning /api/salud, /api/clase/grupos and the seed's
 * output into a short summary. No I/O here, so it can be tested.
 */
import type { Salud } from "../app/api/salud/estado";
import type { ApiGroup } from "../lib/seed/resolver";

export type DemoArgs = { port: number };

export function parseDemoArgs(argv: string[]): DemoArgs {
  const i = argv.indexOf("--port");
  if (i < 0) return { port: 3000 };
  const port = Number(argv[i + 1]);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("--port tiene que ser un número entre 1 y 65535 (por ejemplo, --port 3001).");
  }
  return { port };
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

/** How to stop the server that stays running in the background. */
export function stopCommand(pid: number, platform: NodeJS.Platform): string {
  return platform === "win32" ? `Stop-Process -Id ${pid}   (PowerShell)` : `kill ${pid}`;
}
