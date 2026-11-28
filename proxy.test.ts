import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { attemptLimiter, PROFESOR_COOKIE, PROFESOR_HEADER, sessionToken } from "@/lib/profesor/acceso";
import { config, proxy } from "./proxy";

beforeEach(() => {
  vi.stubEnv("PROFESOR_CODIGO", "424242");
  attemptLimiter.resetAll();
});
afterEach(() => {
  vi.unstubAllEnvs();
});

const req = (path: string, init: { header?: string; cookie?: string } = {}) =>
  new NextRequest(`http://localhost:3000${path}`, {
    headers: {
      ...(init.header ? { [PROFESOR_HEADER]: init.header } : {}),
      ...(init.cookie ? { cookie: `${PROFESOR_COOKIE}=${init.cookie}` } : {}),
    },
  });
const passes = (res: Response) => res.headers.get("x-middleware-next") === "1";

describe("proxy (#159)", () => {
  it("solo vigila el panel y /api/clase: las rutas del alumno y /api/salud ni pasan por aquí", () => {
    expect(config.matcher).toEqual(["/profesor", "/profesor/:path*", "/api/clase/:path*"]);
  });

  it("sin código: /api/clase/* responde 401 con JSON en castellano", async () => {
    const res = proxy(req("/api/clase/mapa"));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: expect.stringContaining("código de profesor") });
  });

  it("sin código: /profesor redirige a /profesor/entrar, recordando adónde iba", () => {
    const res = proxy(req("/profesor/resumen?proyector=1"));
    expect(res.status).toBe(307);
    const location = new URL(res.headers.get("location")!);
    expect(location.pathname).toBe("/profesor/entrar");
    expect(location.searchParams.get("siguiente")).toBe("/profesor/resumen?proyector=1");
  });

  it("la página para entrar siempre está abierta", () => {
    expect(passes(proxy(req("/profesor/entrar")))).toBe(true);
  });

  it("con la cookie del profesor, o con la cabecera de los scripts, pasa", () => {
    expect(passes(proxy(req("/profesor", { cookie: sessionToken("424242", Date.now()) })))).toBe(true);
    expect(passes(proxy(req("/api/clase/alumno/x", { header: "424242" })))).toBe(true);
  });

  it("con un código malo o una cookie de otro código, no", () => {
    expect(proxy(req("/api/clase/grupos", { header: "000000" })).status).toBe(401);
    expect(proxy(req("/api/clase/grupos", { cookie: sessionToken("000000", Date.now()) })).status).toBe(401);
  });
});

describe("límite de intentos por la cabecera (R1-1 de #171)", () => {
  it("los códigos malos por la cabecera cuentan en el mismo límite que el formulario: el 6.º ya da 429", () => {
    const statuses = Array.from({ length: 8 }, (_, i) => proxy(req("/api/clase/mapa", { header: `00000${i}` })).status);
    expect(statuses).toEqual([401, 401, 401, 401, 401, 429, 429, 429]);
  });

  it("mientras dura el bloqueo, el código bueno también da 429: no dice cuál era el bueno", () => {
    for (let i = 0; i < 5; i++) proxy(req("/api/clase/mapa", { header: "000000" }));
    expect(proxy(req("/api/clase/mapa", { header: "424242" })).status).toBe(429);
  });

  it("la cookie del profesor no se ve afectada por el bloqueo", () => {
    for (let i = 0; i < 5; i++) proxy(req("/api/clase/mapa", { header: "000000" }));
    expect(passes(proxy(req("/profesor", { cookie: sessionToken("424242", Date.now()) })))).toBe(true);
  });
});
