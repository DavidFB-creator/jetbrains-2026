import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FAMILIA_COOKIE, FAMILY_SESSION_MS, familyToken } from "@/lib/familia/acceso";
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
  it("solo vigila el panel, /api/clase y lo de las familias: las rutas del alumno y /api/salud ni pasan por aquí", () => {
    expect(config.matcher).toEqual([
      "/profesor",
      "/profesor/:path*",
      "/api/clase/:path*",
      "/familia",
      "/familia/:path*",
      "/api/familia/:path*",
    ]);
  });

  it("sin código: /api/clase/* responde 401 con JSON en el idioma de la cookie, catalán sin ella (#265)", async () => {
    const res = proxy(req("/api/clase/mapa"));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Necessites el codi de docent. Posa'l a /profesor/entrar." });
    for (const [idioma, texto] of [
      ["es", "Necesitas el código de profesor. Ponlo en /profesor/entrar."],
      ["en", "You need the teacher code. Enter it at /profesor/entrar."],
    ]) {
      const conIdioma = proxy(new NextRequest("http://localhost:3000/api/clase/mapa", { headers: { cookie: `idioma=${idioma}` } }));
      expect(await conIdioma.json(), idioma).toEqual({ error: texto });
    }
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

describe("familias (#198)", () => {
  const STUDENT = "0b0e7c1e-6a3f-4c55-9d2e-5f1a2b3c4d5e";
  const familyReq = (path: string, cookie?: string, method = "GET") =>
    new NextRequest(`http://localhost:3000${path}`, { method, headers: cookie ? { cookie: `${FAMILIA_COOKIE}=${cookie}` } : {} });
  const token = (now = Date.now()) => familyToken({ id: 7, studentId: STUDENT, codeHash: "hash" }, now);

  it("sin la cookie de la familia: la API da 401 y las páginas llevan a /familia/entrar, recordando adónde iba", async () => {
    const api = proxy(familyReq("/api/familia/resumen"));
    expect(api.status).toBe(401);
    expect(await api.json()).toEqual({ error: "Necessiteu el codi de la família. Poseu-lo a /familia/entrar." });
    const page = proxy(familyReq("/familia/hoy?x=1"));
    expect(page.status).toBe(307);
    const location = new URL(page.headers.get("location")!);
    expect(location.pathname).toBe("/familia/entrar");
    expect(location.searchParams.get("siguiente")).toBe("/familia/hoy?x=1");
  });

  it("la página y la puerta para entrar siempre están abiertas", () => {
    expect(passes(proxy(familyReq("/familia/entrar")))).toBe(true);
    expect(passes(proxy(familyReq("/api/familia/entrar", undefined, "POST")))).toBe(true);
  });

  it("con una cookie bien formada y sin caducar, pasa (la firma y si está revocada las mira cada ruta)", () => {
    expect(passes(proxy(familyReq("/api/familia/resumen", token())))).toBe(true);
    expect(passes(proxy(familyReq("/familia", token())))).toBe(true);
  });

  it("una cookie caducada, rota o la del profesor no abren lo de las familias", () => {
    const old = token(Date.now() - FAMILY_SESSION_MS - 1000);
    expect(proxy(familyReq("/api/familia/resumen", old)).status).toBe(401);
    expect(proxy(familyReq("/api/familia/resumen", "basura")).status).toBe(401);
    const teacher = new NextRequest("http://localhost:3000/api/familia/resumen", {
      headers: { cookie: `${PROFESOR_COOKIE}=${sessionToken("424242", Date.now())}` },
    });
    expect(proxy(teacher).status).toBe(401);
  });

  it("y la cookie de una familia no abre el panel del profesor", () => {
    const res = proxy(new NextRequest("http://localhost:3000/api/clase/mapa", { headers: { cookie: `${FAMILIA_COOKIE}=${token()}` } }));
    expect(res.status).toBe(401);
  });
});

describe("MODO_DEMO: el docente entra sin código (#285)", () => {
  beforeEach(() => vi.stubEnv("MODO_DEMO", "1"));
  const teacherCookie = (res: Response) => res.headers.get("set-cookie")?.match(new RegExp(`${PROFESOR_COOKIE}=([^;]+)`))?.[1];

  it("/profesor/entrar da la cookie firmada y lleva al panel, o adonde iba", () => {
    const res = proxy(req("/profesor/entrar"));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location")!).pathname).toBe("/profesor");
    const token = teacherCookie(res);
    expect(token).toBeTruthy();
    // The same signed cookie as with the code: it opens the API.
    expect(passes(proxy(req("/api/clase/mapa", { cookie: token })))).toBe(true);
    const next = proxy(req("/profesor/entrar?siguiente=/profesor/resumen?proyector=1"));
    expect(new URL(next.headers.get("location")!).pathname + new URL(next.headers.get("location")!).search).toBe("/profesor/resumen?proyector=1");
  });

  it("nunca lleva fuera del panel", () => {
    for (const siguiente of ["https://evil.example", "//evil.example", "/alumno", "/\evil.example"]) {
      const res = proxy(req(`/profesor/entrar?siguiente=${encodeURIComponent(siguiente)}`));
      expect(new URL(res.headers.get("location")!).pathname, siguiente).toBe("/profesor");
      expect(new URL(res.headers.get("location")!).origin).toBe("http://localhost:3000");
    }
  });

  it("una página del panel sin cookie se abre y la recibe; la API sigue pidiéndola", async () => {
    const page = proxy(req("/profesor/tutorias"));
    expect(passes(page)).toBe(true);
    expect(teacherCookie(page)).toBeTruthy();
    expect(proxy(req("/api/clase/mapa")).status).toBe(401);
  });

  it("con MODO_DEMO a 0, como siempre: la puerta pide el código", () => {
    vi.stubEnv("MODO_DEMO", "0");
    expect(passes(proxy(req("/profesor/entrar")))).toBe(true);
    expect(proxy(req("/profesor")).status).toBe(307);
  });
});
