// Safety net for the teacher code (#159, #178). Finds every route of the app on its own
// (app/api/**/route.ts and app/**/page.tsx) and checks, through proxy.ts's real `matcher` (compiled
// with Next's own functions) and the real proxy, that every teacher route asks for the code and
// that the student's routes ask for nothing. A route in neither list makes the test fail, so a new
// or moved route can't stay outside the proxy without anyone deciding it.
// Also checks that what a student gets back never carries another student's data.
import { readdirSync } from "node:fs";
import path from "node:path";
import * as pageStaticInfo from "next/dist/build/analysis/get-page-static-info";
import { getMiddlewareRouteMatcher } from "next/dist/shared/lib/router/utils/middleware-route-matcher";
import { NextRequest } from "next/server";
import type OpenAI from "openai";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { getAiClient } from "@/lib/ai/client";
import { pushTestSchema } from "@/lib/db/testing";
import { FAMILIA_COOKIE, familyToken } from "@/lib/familia/acceso";
import { attemptLimiter, PROFESOR_COOKIE, PROFESOR_HEADER, sessionToken } from "@/lib/profesor/acceso";
import { getStudentId } from "@/lib/session";
import { GET as getEjercicios } from "./app/api/ejercicios/route";
import { POST as postIntento } from "./app/api/intento/route";
import { POST as postSesion } from "./app/api/sesion/route";
import { POST as postTutor } from "./app/api/tutor/route";
import { config, proxy } from "./proxy";

vi.mock("@/lib/session", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/session")>()),
  getStudentId: vi.fn(),
}));
vi.mock("@/lib/ai/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/ai/client")>()),
  getAiClient: vi.fn(),
}));

// ── 1. Every route, through the matcher and the proxy ──────────────────────────────────

/** The student's routes and pages, and the two doors to enter and leave: nobody needs a code here. */
const OPEN = new Set([
  "/",
  "/alumno",
  "/api/sesion",
  "/api/ejercicios",
  "/api/intento",
  "/api/tutor",
  "/api/salud",
  "/profesor/entrar",
  "/api/profesor/entrar",
  "/api/profesor/salir",
  // Families and office hours (#198): the families' door, the public timetable, and the messages,
  // which the route itself gives only to a student (studentId cookie) or a family (familia cookie).
  // The families' door, now that its page exists (#200; proxy.ts already left it open).
  "/familia/entrar",
  "/api/familia/entrar",
  "/api/tutorias/horario",
  "/api/tutorias/mensajes",
  // The student's own alumnito (#214): the route only ever reads and changes the cookie's student.
  "/api/alumno/apariencia",
  "/api/alumno/salir", // the student signs out (#350): deletes only their own cookie
  "/api/alumno/familia", // the student makes their own family link: only for themselves
  // The whiteboard the teacher shares (#201): the strokes only while it is shared. Drawing on
  // it is PUT /api/clase/pizarra, which is the teacher's.
  "/api/pizarra",
  // «¿Cómo os ha ido?» (#218): the route itself asks for the studentId cookie and gives each
  // student only their own answer. The class mood is GET /api/clase/animo, the teacher's.
  "/api/animo",
  // «Levantar la mano» (#219): the route itself asks for the studentId cookie and only touches
  // the student's own hand. The list and lowering them are /api/clase/manos/**, the teacher's.
  "/api/mano",
]);
/** The teacher's: the panel and its API. */
const isTeacher = (route: string) => route === "/profesor" || route.startsWith("/profesor/") || route.startsWith("/api/clase/");
/** The families' (#198): their pages and API ask for the `familia` cookie. */
const isFamily = (route: string) => route === "/familia" || route.startsWith("/familia/") || route.startsWith("/api/familia/");

const APP = path.join(process.cwd(), "app");
const SAMPLE_ID = "00000000-0000-4000-8000-000000000000";

/** app/api/clase/alumno/[id]/route.ts → /api/clase/alumno/[id]; app/page.tsx → /. Route groups «(x)» don't count. */
function discoverRoutes(dir = APP): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...discoverRoutes(full));
    else if (/^(page\.tsx|route\.ts)$/.test(entry.name)) {
      const segments = path
        .relative(APP, dir)
        .split(path.sep)
        .filter((s) => s && !/^\(.*\)$/.test(s));
      found.push(`/${segments.join("/")}`);
    }
  }
  return [...new Set(found)].sort();
}
/** A real path for a route: each dynamic segment gets a sample value. */
const samplePath = (route: string) => route.replace(/\[\.\.\.[^\]]+\]/g, "a/b").replace(/\[[^\]]+\]/g, SAMPLE_ID);

// Exported by Next's JavaScript, but not by its types.
const { getMiddlewareMatchers } = pageStaticInfo as unknown as {
  getMiddlewareMatchers(matcher: unknown, nextConfig: object): Parameters<typeof getMiddlewareRouteMatcher>[0];
};

// proxy.ts's matcher, compiled the way Next compiles it at build time and matched the way it matches it.
const matches = getMiddlewareRouteMatcher(getMiddlewareMatchers(config.matcher, {}));

type Auth = "none" | "cookie" | "header" | "familia";
/** A well-formed family cookie: the proxy only asks for one; its signature is checked by each route. */
const familyCookie = () => familyToken({ id: 1, studentId: SAMPLE_ID, codeHash: "hash" }, Date.now());

const request = (pathname: string, auth: Auth) =>
  new NextRequest(`http://localhost:3000${pathname}`, {
    headers:
      auth === "header"
        ? { [PROFESOR_HEADER]: "424242" }
        : auth === "cookie"
          ? { cookie: `${PROFESOR_COOKIE}=${sessionToken("424242", Date.now())}` }
          : auth === "familia"
            ? { cookie: `${FAMILIA_COOKIE}=${familyCookie()}` }
            : {},
  });

/** What a request meets: «sin proxy» if the matcher lets it by, or what the proxy answers. */
function reach(pathname: string, auth: Auth): string {
  const req = request(pathname, auth);
  if (!matches(pathname, req as never, {})) return "sin proxy";
  const res = proxy(req);
  if (res.headers.get("x-middleware-next") === "1") return "pasa";
  if (res.status === 307) return `a ${new URL(res.headers.get("location")!).pathname}`;
  return String(res.status);
}

describe("red de seguridad: toda ruta del profesor pide el código (#178)", () => {
  const routes = discoverRoutes();

  beforeEach(() => {
    vi.stubEnv("PROFESOR_CODIGO", "424242");
    attemptLimiter.resetAll();
  });
  afterAll(() => {
    vi.unstubAllEnvs();
  });

  it("encuentra las rutas solo (las del alumno, las del profesor y las de entrar y salir)", () => {
    expect(routes.length, `rutas encontradas: ${routes.join(", ")}`).toBeGreaterThanOrEqual(15);
    for (const known of ["/api/clase/mapa", "/api/clase/alumno/[id]", "/profesor", "/api/intento", "/"]) expect(routes).toContain(known);
  });

  it("toda ruta está clasificada: si aparece una nueva, alguien tiene que decidir si es del profesor o del alumno", () => {
    const unclassified = routes.filter((r) => !OPEN.has(r) && !isTeacher(r) && !isFamily(r));
    expect(
      unclassified,
      `Rutas sin clasificar: ${unclassified.join(", ")}. Si son del profesor, muévelas a /api/clase o /profesor; si son de las familias, a /api/familia o /familia; si son del alumno, añádelas a OPEN en seguridad.test.ts.`,
    ).toEqual([]);
  });

  it("las de las familias (#198), sin su cookie o con la del profesor: la API da 401 y las páginas llevan a /familia/entrar; con ella, pasan", () => {
    const family = routes.filter((r) => !OPEN.has(r) && isFamily(r));
    expect(family).toEqual(expect.arrayContaining(["/api/familia/resumen", "/api/familia/salir"]));
    const blocked = (r: string) => (r.startsWith("/api/") ? "401" : "a /familia/entrar");
    for (const auth of ["none", "cookie", "header"] as const) {
      const got = Object.fromEntries(family.map((r) => [r, reach(samplePath(r), auth)]));
      expect(got, `con «${auth}»`).toEqual(Object.fromEntries(family.map((r) => [r, blocked(r)])));
    }
    for (const r of family) expect(reach(samplePath(r), "familia"), `${r} con la cookie de la familia`).toBe("pasa");
  });

  it("la cookie de una familia no abre nada del profesor", () => {
    for (const r of routes.filter((x) => !OPEN.has(x) && isTeacher(x))) {
      expect(reach(samplePath(r), "familia"), r).toBe(r.startsWith("/api/") ? "401" : "a /profesor/entrar");
    }
  });

  it("las del profesor, sin código: la API da 401 y las páginas llevan a /profesor/entrar", () => {
    const teacher = routes.filter((r) => !OPEN.has(r) && isTeacher(r));
    expect(teacher.length).toBeGreaterThan(5);
    const got = Object.fromEntries(teacher.map((r) => [r, reach(samplePath(r), "none")]));
    const expected = Object.fromEntries(teacher.map((r) => [r, r.startsWith("/api/") ? "401" : "a /profesor/entrar"]));
    expect(got, "una ruta del profesor que da «sin proxy» o «pasa» está abierta a cualquiera").toEqual(expected);
  });

  it("las del profesor, con la cookie o con la cabecera de los scripts, pasan", () => {
    for (const r of routes.filter((x) => !OPEN.has(x) && isTeacher(x))) {
      expect(reach(samplePath(r), "cookie"), `${r} con la cookie`).toBe("pasa");
      expect(reach(samplePath(r), "header"), `${r} con la cabecera`).toBe("pasa");
    }
  });

  it("las del alumno, /api/salud y las de entrar y salir no piden nada", () => {
    const open = routes.filter((r) => OPEN.has(r));
    expect(open.sort()).toEqual([...OPEN].sort());
    for (const r of open) expect(["sin proxy", "pasa"], `${r} sin código`).toContain(reach(samplePath(r), "none"));
  });
});

// ── 2. A student never gets another student's data ─────────────────────────────────────

const EXERCISE = "contar-hasta-5";
const BRUNO = { name: "Bruno Zeta", mark: "marca-de-bruno-7731", evidence: "El alumno escribe marca-de-bruno-7731 en su código." };

// Simulated OpenAI. The diagnosis quotes Bruno's mark when it sees it, so his evidence is recognisable.
const create = vi.fn(async (body: { input?: unknown; text?: { format?: { name?: string } } }) => {
  if (body.text?.format?.name === "diagnosis") {
    const evidence = String(body.input).includes(BRUNO.mark) ? BRUNO.evidence : "El alumno usa range(1, 5) y espera llegar al 5.";
    return { output_text: JSON.stringify({ category: "range_includes_end", confidence: 0.9, evidence }) };
  }
  return { output_text: JSON.stringify({ reply: "¿Cuál es el último número que imprime ahora?" }) };
});

const json = (url: string, body: unknown) =>
  new Request(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const ids: Record<"ana" | "bruno", string> = { ana: "", bruno: "" };
const as = (who: "ana" | "bruno") => vi.mocked(getStudentId).mockResolvedValue(ids[who]);

describe("el alumno nunca ve datos de otros alumnos (#178)", () => {
  beforeAll(async () => {
    await pushTestSchema();
    vi.mocked(getAiClient).mockReturnValue({ client: { responses: { create } } as unknown as OpenAI, model: "simulado", reasoningEffort: "low" });
    for (const [who, name] of [["ana", "Ana Alfa"], ["bruno", BRUNO.name]] as const) {
      ids[who] = ((await (await postSesion(json("http://localhost/api/sesion", { name }))).json()) as { studentId: string }).studentId;
    }
  });

  // One test on purpose: Vitest clears the mock's calls between tests, and the control below
  // needs Bruno's calls and Ana's in the same run.
  it("en lo que Ana recibe (ejercicios, intento y Tutor) no hay nada de Bruno, ni en lo que se le manda a la IA por ella", async () => {
    const prompts = () => create.mock.calls.map(([body]) => JSON.stringify(body));

    // Bruno first: an attempt and a message to the Tutor, each with his mark.
    as("bruno");
    await postIntento(json("http://localhost/api/intento", { exerciseId: EXERCISE, answer: `# ${BRUNO.mark}\nfor i in range(1, 5):\n    print(i)\n`, output: "1\n2\n3\n4\n", passed: false, timedOut: false }));
    await postTutor(json("http://localhost/api/tutor", { exerciseId: EXERCISE, message: `No entiendo, ${BRUNO.mark}` }));
    const brunoPrompts = prompts();
    // Control: Bruno's data did reach his own AI calls, so the test would see it if it leaked.
    expect(brunoPrompts.some((p) => p.includes(BRUNO.mark)), "lo de Bruno llega a su propia IA").toBe(true);

    // Then Ana, in the same exercise.
    as("ana");
    const received = [
      await (await getEjercicios()).text(),
      await (await postIntento(json("http://localhost/api/intento", { exerciseId: EXERCISE, answer: "for i in range(1, 5):\n    print(i)\n", output: "1\n2\n3\n4\n", passed: false, timedOut: false }))).text(),
      await (await postTutor(json("http://localhost/api/tutor", { exerciseId: EXERCISE, message: "¿Por qué no llega al 5?" }))).text(),
    ];
    const anaPrompts = prompts().slice(brunoPrompts.length);
    expect(anaPrompts.length, "Ana provoca al menos su diagnóstico y su Tutor").toBeGreaterThanOrEqual(2);

    for (const secret of [BRUNO.name, "Bruno", BRUNO.mark, BRUNO.evidence, ids.bruno]) {
      for (const [i, text] of received.entries()) {
        expect(text, `la respuesta ${["/api/ejercicios", "/api/intento", "/api/tutor"][i]} a Ana lleva «${secret}»`).not.toContain(secret);
      }
      for (const prompt of anaPrompts) expect(prompt, `lo que se manda a la IA por Ana lleva «${secret}»`).not.toContain(secret);
    }
  });
});
