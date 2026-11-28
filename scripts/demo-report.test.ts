import { describe, expect, it } from "vitest";
import type { Salud } from "../app/api/salud/estado";
import { groupsSummary, isBuildInput, needsBuild, parseDemoArgs, saludSummary, seedSummary, stopCommand } from "./demo-report";

const salud = (ia: Partial<Salud["ia"]> = {}, rest: Partial<Salud> = {}): Salud => ({
  ok: true,
  db: "ok",
  ejercicios: 8,
  errores: 6,
  ia: { configurada: true, modelo: "gpt-5.6-luna", esfuerzo: "low", responde: true, ms: 1124, ...ia },
  ...rest,
});

describe("parseDemoArgs", () => {
  it("puerto 3000 por defecto y --port N si se pasa", () => {
    expect(parseDemoArgs([])).toEqual({ port: 3000 });
    expect(parseDemoArgs(["--port", "3001"])).toEqual({ port: 3001 });
  });

  it("un puerto que no es válido da un error en castellano", () => {
    for (const bad of [["--port"], ["--port", "abc"], ["--port", "0"], ["--port", "70000"], ["--port", "30.5"]]) {
      expect(() => parseDemoArgs(bad)).toThrow(/--port tiene que ser un número/);
    }
  });
});

describe("isBuildInput y needsBuild", () => {
  it("el código de la app y la configuración cuentan; los tests, los scripts y los docs no", () => {
    for (const p of ["app/profesor/page.tsx", "lib/ai/tutor.ts", "components/alumno/Editor.tsx", "lib/exercises/data/x.json", "package.json", "next.config.ts"]) {
      expect(isBuildInput(p), p).toBe(true);
    }
    for (const p of ["app/api/salud/route.test.ts", "scripts/demo-preparar.ts", "docs/demo.md", "README.md", "vitest.config.mts"]) {
      expect(isBuildInput(p), p).toBe(false);
    }
  });

  it("sin build, o con código más nuevo que la build, hay que construir", () => {
    expect(needsBuild(null, 0)).toBe(true);
    expect(needsBuild(1_000, 2_000)).toBe(true);
    expect(needsBuild(2_000, 1_000)).toBe(false);
    expect(needsBuild(2_000, 2_000)).toBe(false);
  });
});

describe("saludSummary", () => {
  it("todo bien: cuatro ✅ con el modelo y los ms de la IA", () => {
    const { lines, iaOk } = saludSummary(salud());
    expect(iaOk).toBe(true);
    expect(lines).toEqual([
      "✅ Base de datos",
      "✅ Ejercicios: 8",
      "✅ Errores típicos: 6",
      "✅ IA: gpt-5.6-luna responde en 1124 ms (esfuerzo low)",
    ]);
  });

  it("clave mal puesta: ❌ en la IA con la pista de /api/salud, y el resto sigue en ✅", () => {
    const pista = "OpenAI ha rechazado la clave (401). Revisa OPENAI_API_KEY en .env.local.";
    const { lines, iaOk } = saludSummary(salud({ responde: false, ms: 320, pista }, { ok: false }));
    expect(iaOk).toBe(false);
    expect(lines.slice(0, 3).every((l) => l.startsWith("✅"))).toBe(true);
    expect(lines[3]).toBe(`❌ IA: gpt-5.6-luna no responde (320 ms). ${pista}`);
  });

  it("sin clave: ❌ que dice qué poner en .env.local", () => {
    const { lines, iaOk } = saludSummary(salud({ configurada: false, esfuerzo: null, responde: undefined, ms: undefined }));
    expect(iaOk).toBe(false);
    expect(lines[3]).toContain("OPENAI_API_KEY y OPENAI_MODEL en .env.local");
  });

  it("la base de datos o un JSON roto salen con su mensaje", () => {
    const { lines } = saludSummary(salud({}, { db: "SQLITE_CANTOPEN", ejercicios: "roto.json no es un ejercicio válido" }));
    expect(lines[0]).toBe("❌ Base de datos: SQLITE_CANTOPEN");
    expect(lines[1]).toBe("❌ Ejercicios: roto.json no es un ejercicio válido");
  });
});

describe("groupsSummary", () => {
  const people = (n: number) => Array.from({ length: n }, (_, i) => ({ id: String(i), name: `A${i}` }));

  it("tamaños de mayor a menor y una línea por grupo", () => {
    const lines = groupsSummary([
      { category: "off_by_one", name: "Se pasa o se queda corto por uno", students: people(3) },
      { category: "range_includes_end", name: "Cree que range(n) incluye n", students: people(6) },
      { category: "indentation_scope", name: "La sangría saca una línea del bucle", students: people(4) },
    ]);
    expect(lines).toEqual([
      "✅ 3 grupos: 6 · 4 · 3",
      "   6 · Cree que range(n) incluye n",
      "   4 · La sangría saca una línea del bucle",
      "   3 · Se pasa o se queda corto por uno",
    ]);
  });

  it("sin grupos: ❌ que apunta a la IA", () => {
    expect(groupsSummary([])[0]).toMatch(/^❌ Sin grupos/);
  });
});

describe("seedSummary", () => {
  it("solo la línea final y los errores o avisos, no cada intento", () => {
    const output = [
      "> radar-de-clase@0.1.0 seed:clase",
      "Clase simulada: 21 alumnos contra http://localhost:3000",
      "  ✅ Ana · contar-hasta-5",
      "  ❌ Luis · suma-lista",
      "⚠ /api/tutor aún no existe: se omiten las preguntas al Tutor.",
      "✘ Marta: /api/intento respondió 500",
      "",
      "Hecho en 41 s: 21 alumnos, 165 intentos (98 resueltos), 1 mensaje al Tutor, 1 errores.",
    ].join("\r\n");
    expect(seedSummary(output)).toEqual([
      "Hecho en 41 s: 21 alumnos, 165 intentos (98 resueltos), 1 mensaje al Tutor, 1 errores.",
      "⚠ /api/tutor aún no existe: se omiten las preguntas al Tutor.",
      "✘ Marta: /api/intento respondió 500",
    ]);
  });
});

describe("stopCommand", () => {
  it("PowerShell en Windows y kill en el resto", () => {
    expect(stopCommand(4242, "win32")).toBe("Stop-Process -Id 4242   (PowerShell)");
    expect(stopCommand(4242, "linux")).toBe("kill 4242");
  });
});
