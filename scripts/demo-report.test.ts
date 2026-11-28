import { describe, expect, it } from "vitest";
import type { Salud } from "../app/api/salud/estado";
import {
  classSize,
  formatPidFile,
  groupsSummary,
  isBuildInput,
  isYes,
  listenersFromLsof,
  listenersFromNetstat,
  listenersFromSs,
  needsBuild,
  parseDemoArgs,
  parsePidFile,
  planDatabase,
  planStop,
  pyodideLine,
  saludSummary,
  seedSummary,
} from "./demo-report";
import { UserError } from "./errores";

const salud = (ia: Partial<Salud["ia"]> = {}, rest: Partial<Salud> = {}): Salud => ({
  ok: true,
  db: "ok",
  ejercicios: 8,
  errores: 6,
  ia: { configurada: true, modelo: "gpt-5.6-luna", esfuerzo: "low", responde: true, ms: 1124, ...ia },
  ...rest,
});

describe("parseDemoArgs", () => {
  it("puerto 3000 por defecto y --port N si se pasa; sin opciones, la demo de siempre", () => {
    expect(parseDemoArgs([])).toEqual({ port: 3000, clase: false, nueva: false, si: false });
    expect(parseDemoArgs(["--port", "3001"])).toMatchObject({ port: 3001, clase: false });
  });

  it("un puerto que no es válido da un error en castellano", () => {
    for (const bad of [["--port"], ["--port", "abc"], ["--port", "0"], ["--port", "70000"], ["--port", "30.5"]]) {
      expect(() => parseDemoArgs(bad)).toThrow(/--port tiene que ser un número/);
    }
  });

  it("--clase, --nueva y --si, en cualquier orden y con --port", () => {
    expect(parseDemoArgs(["--clase"])).toEqual({ port: 3000, clase: true, nueva: false, si: false });
    expect(parseDemoArgs(["--si", "--port", "3005", "--nueva", "--clase"])).toEqual({ port: 3005, clase: true, nueva: true, si: true });
  });

  it("--nueva sin --clase, o --si sin --nueva, es un error: nunca se borra nada por una opción mal puesta", () => {
    expect(() => parseDemoArgs(["--nueva"])).toThrow(/--nueva solo vale con --clase/);
    // Expected errors: the scripts show only the message, without the stack (#127).
    expect(() => parseDemoArgs(["--nueva"])).toThrow(UserError);
    expect(() => parseDemoArgs(["--port", "x"])).toThrow(UserError);
    expect(() => parseDemoArgs(["--clase", "--si"])).toThrow(/--si solo vale con --clase --nueva/);
    expect(() => parseDemoArgs(["--si"])).toThrow(/--si solo vale/);
  });
});

describe("planDatabase", () => {
  const none = { clase: false, nueva: false, si: false };

  it("sin --clase: data/demo.db, se borra siempre y lleva la clase simulada (como antes)", () => {
    for (const exists of [true, false]) {
      expect(planDatabase(none, exists)).toEqual({ file: "data/demo.db", databaseUrl: "file:data/demo.db", action: "reset", seed: true });
    }
  });

  it("--clase: data/clase.db sin seed; si ya existe se conserva", () => {
    expect(planDatabase({ ...none, clase: true }, true)).toEqual({ file: "data/clase.db", databaseUrl: "file:data/clase.db", action: "keep", seed: false });
    expect(planDatabase({ ...none, clase: true }, false)).toMatchObject({ file: "data/clase.db", action: "reset", seed: false });
  });

  it("--clase --nueva: pregunta antes de borrar una clase que existe; con --si, no pregunta", () => {
    expect(planDatabase({ clase: true, nueva: true, si: false }, true).action).toBe("ask");
    expect(planDatabase({ clase: true, nueva: true, si: true }, true).action).toBe("reset");
    // If there is nothing to lose, there is nothing to ask.
    expect(planDatabase({ clase: true, nueva: true, si: false }, false).action).toBe("reset");
  });

  it("solo «s», «si» o «sí» confirman; Enter o cualquier otra cosa es que no", () => {
    for (const yes of ["s", "S", " si ", "Sí"]) expect(isYes(yes), yes).toBe(true);
    for (const no of ["", "n", "no", "sii", "yes", "s s"]) expect(isYes(no), no).toBe(false);
  });

  it("classSize dice cuántos alumnos hay ya", () => {
    expect(classSize(0)).toContain("aún no tiene alumnos");
    expect(classSize(1)).toBe("👥 La clase ya tiene 1 alumno.");
    expect(classSize(23)).toBe("👥 La clase ya tiene 23 alumnos.");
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

describe("data/demo-server.pid", () => {
  it("la primera línea sigue siendo el PID solo, y después va el puerto", () => {
    const text = formatPidFile(4242, 3000);
    expect(text.split("\n")[0]).toBe("4242");
    expect(parsePidFile(text)).toEqual({ pid: 4242, port: 3000 });
  });

  it("un .pid de antes de demo:parar (solo el PID, quizá con CRLF) se lee sin puerto", () => {
    expect(parsePidFile("4242\r\n")).toEqual({ pid: 4242, port: null });
    expect(parsePidFile("4242\nport=99999\n")).toEqual({ pid: 4242, port: null });
  });

  it("sin un PID válido en la primera línea, null", () => {
    for (const bad of ["", "\n", "abc\nport=3000", "-5", "0", "12.5"]) expect(parsePidFile(bad), JSON.stringify(bad)).toBeNull();
  });
});

describe("quién escucha en el puerto", () => {
  it("netstat de Windows: solo los sockets que escuchan en ese puerto, también con el estado traducido y en IPv6", () => {
    const netstat = [
      "Conexiones activas",
      "  Proto  Dirección local          Dirección remota        Estado           PID",
      "  TCP    0.0.0.0:3000           0.0.0.0:0              ESCUCHANDO       4242",
      "  TCP    [::]:3000              [::]:0                 LISTENING        4242",
      "  TCP    127.0.0.1:3000         127.0.0.1:52144        ESTABLISHED      4242",
      "  TCP    127.0.0.1:52144        127.0.0.1:3000         ESTABLISHED      9999",
      "  TCP    0.0.0.0:30000          0.0.0.0:0              LISTENING        7777",
      "  UDP    0.0.0.0:3000           *:*                                     5555",
    ].join("\r\n");
    expect(listenersFromNetstat(netstat, 3000)).toEqual([4242]);
    expect(listenersFromNetstat(netstat, 3001)).toEqual([]);
  });

  it("lsof -t y ss -ltnp", () => {
    expect(listenersFromLsof("4242\n4243\n")).toEqual([4242, 4243]);
    expect(listenersFromLsof("")).toEqual([]);
    expect(listenersFromSs('LISTEN 0 511 *:3000 *:* users:(("next-server",pid=4242,fd=21),("node",pid=4242,fd=22))')).toEqual([4242]);
  });
});

describe("planStop", () => {
  const checked = (alive: boolean, listeners: number[] | null, port: number | null = 3000) =>
    planStop({ kind: "checked", pidFile: { pid: 4242, port }, alive, listeners });

  it("sin .pid: «No hay ninguna demo en marcha», exit 0 y sin matar nada", () => {
    expect(planStop({ kind: "no-file" })).toMatchObject({ kill: false, removePidFile: false, exitCode: 0, message: expect.stringContaining("No hay ninguna demo en marcha") });
  });

  it("solo para el proceso si está vivo y es el que escucha en el puerto guardado", () => {
    expect(checked(true, [4242])).toMatchObject({ kill: true, removePidFile: true, exitCode: 0 });
  });

  it("proceso muerto: no mata nada, lo dice y borra el .pid viejo", () => {
    const plan = checked(false, []);
    expect(plan).toMatchObject({ kill: false, removePidFile: true, exitCode: 0 });
    expect(plan.message).toContain("No hay ninguna demo en marcha: el proceso 4242 ya no existe");
  });

  it("PID reutilizado por otro programa: no lo mata, ni al que escucha en el puerto", () => {
    const nobody = checked(true, []);
    expect(nobody).toMatchObject({ kill: false, removePidFile: true, exitCode: 0 });
    expect(nobody.message).toContain("no es la demo: no escucha en el puerto 3000 (no escucha nadie)");
    const other = checked(true, [7777]);
    expect(other.kill).toBe(false);
    expect(other.message).toContain("ahí escucha el proceso 7777, que tampoco toco");
  });

  it("si no puede comprobarlo (.pid antiguo sin puerto, o sin netstat/lsof/ss), no mata nada y sale con 1", () => {
    expect(checked(true, [], null)).toMatchObject({ kill: false, removePidFile: false, exitCode: 1, message: expect.stringContaining("versión anterior") });
    expect(checked(true, null)).toMatchObject({ kill: false, removePidFile: false, exitCode: 1, message: expect.stringContaining("no encuentro netstat, lsof ni ss") });
  });

  it("un .pid sin PID válido: no mata nada y lo borra", () => {
    expect(planStop({ kind: "invalid-file" })).toMatchObject({ kill: false, removePidFile: true, exitCode: 0 });
  });
});

describe("pyodideLine (#157)", () => {
  it("con la copia local: ✅, dónde, cuánto pesa y si ha copiado algo", () => {
    expect(pyodideLine({ ok: true, dir: "public/pyodide/v0.29.5/full", bytes: 12_304_000, copied: 6 })).toBe(
      "✅ Pyodide en local: public/pyodide/v0.29.5/full (12,3 MB, 6 archivos copiados). «Arregla el bug» funciona sin internet.",
    );
    expect(pyodideLine({ ok: true, dir: "d", bytes: 1_000_000, copied: 0 })).toContain("(1,0 MB, ya estaba)");
  });

  it("sin copia: ⚠, que irá al CDN y por qué", () => {
    expect(pyodideLine({ ok: false, reason: "falta node_modules/pyodide (ejecuta npm install)" })).toBe(
      "⚠ Pyodide se cargará de internet (jsDelivr): falta node_modules/pyodide (ejecuta npm install). Sin red, «Arregla el bug» no funcionará.",
    );
  });
});
