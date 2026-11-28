import { describe, expect, it } from "vitest";
import {
  classifyError,
  clientErrors,
  conclusions,
  latency,
  parseCargaArgs,
  renderCargaReport,
  serverErrors,
  type CargaRun,
  type Sample,
} from "./carga-report";
import { UserError } from "./errores";

describe("parseCargaArgs", () => {
  it("por defecto, 25 alumnos contra localhost:3000, sin log ni informe", () => {
    expect(parseCargaArgs([])).toEqual({ url: "http://localhost:3000", sizes: [25], log: null, informe: false });
  });

  it("--alumnos 10,25,40, --url sin barra final, --log y --informe", () => {
    expect(parseCargaArgs(["--url", "http://localhost:3088/", "--alumnos", "10,25,40", "--log", "data/x.log", "--informe"])).toEqual({
      url: "http://localhost:3088",
      sizes: [10, 25, 40],
      log: "data/x.log",
      informe: true,
    });
  });

  it("las opciones mal puestas son errores esperados (UserError), en castellano", () => {
    expect(() => parseCargaArgs(["--alumnos", "0"])).toThrow(UserError);
    expect(() => parseCargaArgs(["--alumnos", "10,x"])).toThrow(/--alumnos tiene que ser/);
    expect(() => parseCargaArgs(["--url", "localhost:3000"])).toThrow(/--url tiene que empezar por http/);
    expect(() => parseCargaArgs(["--log"])).toThrow(/--log necesita un valor/);
  });
});

describe("latency", () => {
  const s = (ms: number): Sample => ({ ms, status: 200 });
  it("p50, p95, máximo y cuántos pasan de 8 s", () => {
    expect(latency([s(1_000), s(2_000), s(9_000), s(3_000)])).toEqual({ n: 4, p50: 2_000, p95: 9_000, max: 9_000, over8: 1 });
    expect(latency([])).toEqual({ n: 0, p50: null, p95: null, max: null, over8: 0 });
  });
});

describe("clasificación de errores", () => {
  it("429, SQLITE_BUSY, timeout, 5xx y el resto", () => {
    expect(classifyError("RateLimitError: 429 Rate limit reached for gpt-5.6-luna")).toBe("429");
    expect(classifyError("LibsqlError: SQLITE_BUSY: database is locked")).toBe("sqlite_busy");
    expect(classifyError("APIConnectionTimeoutError: Request timed out.")).toBe("timeout");
    expect(classifyError("TimeoutError: The operation was aborted due to timeout")).toBe("timeout");
    expect(classifyError("InternalServerError: 503 Service Unavailable")).toBe("5xx");
    expect(classifyError("TypeError: fetch failed ECONNRESET")).toBe("otro");
  });

  it("del cliente: las respuestas 5xx y las peticiones sin respuesta; un 200 o un 400 no son errores de carga", () => {
    expect(
      clientErrors([
        { ms: 1, status: 200 },
        { ms: 1, status: 400 },
        { ms: 1, status: 500 },
        { ms: 1, status: null, error: "TimeoutError: The operation was aborted due to timeout" },
      ]),
    ).toEqual({ "429": 0, sqlite_busy: 0, timeout: 1, "5xx": 1, otro: 0 });
  });

  it("del log del servidor: una línea por llamada fallida; las pistas de después no cuentan", () => {
    const log = [
      " ✓ Ready in 120ms",
      "Diagnosticador: RateLimitError: 429 Rate limit reached for requests",
      "    at APIError.generate (node_modules/openai/error.js:1:1)",
      "Diagnosticador: APIConnectionTimeoutError: Request timed out.",
      "Diagnosticador: La clave no tiene acceso al modelo x: cambia OPENAI_MODEL en .env.local por uno disponible.",
      "Tutor: InternalServerError: 503 Service Unavailable",
      " ⨯ [Error: SQLITE_BUSY: database is locked]",
      " GET /api/clase/mapa 200 in 12ms",
    ].join("\n");
    expect(serverErrors(log)).toEqual({
      diagnosticador: { "429": 1, sqlite_busy: 0, timeout: 1, "5xx": 0, otro: 0 },
      tutor: { "429": 0, sqlite_busy: 0, timeout: 0, "5xx": 1, otro: 0 },
      rutas: { "429": 0, sqlite_busy: 1, timeout: 0, "5xx": 0, otro: 0 },
    });
  });
});

describe("docs/carga.md", () => {
  const none = { "429": 0, sqlite_busy: 0, timeout: 0, "5xx": 0, otro: 0 };
  const ok = (n: number, ms: number): CargaRun => ({
    n,
    intento: Array.from({ length: n }, (_, i) => ({ ms: ms + i, status: 200 })),
    tutor: Array.from({ length: n }, (_, i) => ({ ms: ms * 2 + i, status: 200 })),
    withoutDiagnosis: 0,
    server: { diagnosticador: { ...none }, tutor: { ...none }, rutas: { ...none } },
  });

  it("una fila por tamaño de clase, con latencias, > 8 s y sin diagnóstico", () => {
    const md = renderCargaReport([ok(10, 1_000), ok(25, 2_000)], { date: "2026-11-28", model: "gpt-5.6-luna", effort: "low", url: "http://localhost:3088" });
    expect(md).toContain("| 10 | 1004 ms · 1009 ms · 1009 ms | 0 | 0 de 10 | 2004 ms · 2009 ms · 2009 ms | 0 |");
    expect(md).toContain("| 25 | Servidor: Diagnosticador | 0 | 0 | 0 | 0 | 0 |");
    expect(md).toContain("**No ha fallado nada**");
    expect(md).toContain("unas 105 llamadas a OpenAI"); // 3 × (10 + 25)
  });

  it("las conclusiones proponen un arreglo por cada clase de error que aparece", () => {
    const run = ok(40, 3_000);
    run.server!.diagnosticador = { ...none, "429": 3, timeout: 5 };
    run.withoutDiagnosis = 8;
    run.intento[0] = { ms: 9_500, status: 200 };
    const lines = conclusions([run]).join("\n");
    expect(lines).toContain("**429 de OpenAI (3)**");
    expect(lines).toContain("**Timeouts (5)**");
    expect(lines).toContain("**8 intentos se quedaron sin diagnóstico**");
    expect(lines).toContain("**1 «Comprobar» tardaron más de 8 s**");
    expect(lines).not.toContain("No ha fallado nada");
  });
});
