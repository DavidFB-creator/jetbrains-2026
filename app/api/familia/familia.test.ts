// Families (#198), through the real routes: the teacher makes a code, the family enters with it
// and only ever sees its own child, without the diagnosis, the solution, the hints or the code.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as postFamilyCode, DELETE as deleteFamilyCode } from "@/app/api/clase/familias/[studentId]/route";
import { GET as getFamilies } from "@/app/api/clase/familias/route";
import { POST as postProfesorEntrar } from "@/app/api/profesor/entrar/route";
import { pushTestSchema } from "@/lib/db/testing";
import { getExercise } from "@/lib/exercises";
import { FAMILIA_COOKIE, familyLimiter } from "@/lib/familia/acceso";
import { attemptLimiter } from "@/lib/profesor/acceso";
import { POST as postEntrar } from "./entrar/route";
import { GET as getResumen } from "./resumen/route";

// Outside a request, connection() has nothing to wait for.
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => {},
}));

const ANA = "0b0e7c1e-6a3f-4c55-9d2e-5f1a2b3c4d5e";
const BRUNO = "11111111-2222-4333-8444-555555555555";
const SECRETS = {
  anaCode: "# codigo-de-ana-5521",
  evidence: "evidencia-secreta-del-diagnostico",
  brunoName: "Bruno Zeta",
  brunoCode: "# codigo-de-bruno-9034",
};

const json = (url: string, body: unknown, cookie?: string) =>
  new Request(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    body: JSON.stringify(body),
  });
const params = (studentId: string) => ({ params: Promise.resolve({ studentId }) });

async function newCode(studentId: string): Promise<string> {
  const res = await postFamilyCode(new Request(`http://localhost/api/clase/familias/${studentId}`, { method: "POST" }), params(studentId));
  expect(res.status).toBe(200);
  const body = (await res.json()) as { code: string; url: string };
  expect(body.url).toBe(`/familia/entrar?codigo=${body.code}`);
  return body.code;
}

/** Enters with a code and returns the Cookie header for the next requests, or the status. */
async function enter(codigo: string): Promise<{ status: number; cookie: string | null }> {
  const res = await postEntrar(json("http://localhost/api/familia/entrar", { codigo }));
  const setCookie = res.headers.get("set-cookie");
  return { status: res.status, cookie: setCookie ? setCookie.split(";")[0] : null };
}

const resumen = (cookie: string, query = "") => getResumen(new Request(`http://localhost/api/familia/resumen${query}`, { headers: { cookie } }));

beforeAll(async () => {
  const { db, schema } = await pushTestSchema();
  await db.insert(schema.students).values([
    { id: ANA, name: "Ana Alfa" },
    { id: BRUNO, name: SECRETS.brunoName },
  ]);
  const [failed] = await db
    .insert(schema.attempts)
    .values([
      { studentId: ANA, exerciseId: "contar-hasta-5", answer: `${SECRETS.anaCode}\nfor i in range(1, 6):\n    print(i)\n`, output: "1\n2\n3\n4\n5\n", passed: true, timedOut: false },
      { studentId: ANA, exerciseId: "cuenta-atras", answer: `${SECRETS.anaCode}\n`, output: "10\n", passed: false, timedOut: false },
      { studentId: BRUNO, exerciseId: "doblar-4-veces", answer: `${SECRETS.brunoCode}\n`, output: "", passed: true, timedOut: false },
    ])
    .returning({ id: schema.attempts.id })
    .then((rows) => rows.slice(1));
  await db.insert(schema.diagnoses).values({
    studentId: ANA,
    exerciseId: "cuenta-atras",
    attemptId: failed.id,
    category: "off_by_one",
    confidence: 0.9,
    evidence: SECRETS.evidence,
  });
});

beforeEach(() => {
  vi.stubEnv("PROFESOR_CODIGO", "424242");
  familyLimiter.resetAll();
  attemptLimiter.resetAll();
});

describe("familias: acceso y resumen (#198)", () => {
  it("el profesor genera un código, la familia entra con él y recibe la cookie (30 días, HttpOnly)", async () => {
    const code = await newCode(ANA);
    const res = await postEntrar(json("http://localhost/api/familia/entrar", { codigo: code.toLowerCase() }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    const setCookie = res.headers.get("set-cookie")!;
    expect(setCookie).toMatch(new RegExp(`^${FAMILIA_COOKIE}=`));
    expect(setCookie).toContain("Max-Age=2592000");
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).not.toContain(code); // the cookie never carries the code
  });

  it("una familia nunca ve a otro alumno, aunque cambie ids en la petición o en la cookie", async () => {
    const { cookie } = await enter(await newCode(ANA));
    for (const query of ["", `?studentId=${BRUNO}`, `?id=${BRUNO}&alumno=${BRUNO}`]) {
      const res = await resumen(cookie!, query);
      expect(res.status).toBe(200);
      const text = await res.text();
      expect(JSON.parse(text).student).toEqual({ name: "Ana Alfa" });
      for (const secret of [SECRETS.brunoName, "Bruno", BRUNO, SECRETS.brunoCode, "doblar-4-veces"]) expect(text).not.toContain(secret);
    }
    // The cookie with Bruno's id instead of Ana's: the signature no longer matches.
    const forged = cookie!.replace(ANA, BRUNO);
    expect(forged).not.toBe(cookie);
    expect((await resumen(forged)).status).toBe(401);
  });

  it("el resumen no lleva category, solution, hints ni el código del alumno (comprobado sobre el JSON)", async () => {
    const { cookie } = await enter(await newCode(ANA));
    const res = await resumen(cookie!);
    const text = await res.text();
    const summary = JSON.parse(text);

    expect(summary).toEqual({
      student: { name: "Ana Alfa" },
      solved: [{ exerciseId: "contar-hasta-5", title: "La escalera de bloques", understood: expect.any(String) }],
      working: [{ exerciseId: "cuenta-atras", title: "El ascensor que no llega abajo", topic: expect.any(String), homeTip: expect.any(String) }],
      lastActivity: expect.any(String),
      officeHours: { slots: [], openNow: false, nextOpen: null, timeZone: expect.any(String) },
    });

    const fix = await getExercise("cuenta-atras");
    const solved = await getExercise("contar-hasta-5");
    const forbidden = [
      "category", "solution", "hints", "answer", "evidence", "targetMisconception", "off_by_one",
      "Se pasa o se queda corto por uno", SECRETS.evidence, SECRETS.anaCode, "range(1, 6)",
      ...(fix?.hints ?? []), ...(solved?.hints ?? []),
      ...(fix?.type === "fix" ? [fix.solution] : []), ...(solved?.type === "fix" ? [solved.solution] : []),
    ];
    for (const secret of forbidden) expect(text, `el resumen lleva «${secret}»`).not.toContain(secret);
  });

  it("un código revocado deja de valer, y también la cookie emitida con él", async () => {
    const code = await newCode(ANA);
    const { cookie } = await enter(code);
    expect((await resumen(cookie!)).status).toBe(200);

    const del = await deleteFamilyCode(new Request(`http://localhost/api/clase/familias/${ANA}`, { method: "DELETE" }), params(ANA));
    expect(await del.json()).toEqual({ ok: true });

    expect((await enter(code)).status).toBe(401);
    const res = await resumen(cookie!);
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: expect.any(String) });
    expect(res.headers.get("set-cookie")).toContain(`${FAMILIA_COOKIE}=;`); // and the cookie is deleted
  });

  it("generar un código nuevo revoca el anterior (como mucho uno activo por alumno)", async () => {
    const first = await newCode(ANA);
    const { cookie } = await enter(first);
    const second = await newCode(ANA);
    expect(second).not.toBe(first);
    expect((await enter(first)).status).toBe(401);
    expect((await resumen(cookie!)).status).toBe(401);
    expect((await enter(second)).status).toBe(200);
  });

  it("el profesor ve qué alumnos tienen código activo, pero nunca el código", async () => {
    const code = await newCode(ANA);
    await deleteFamilyCode(new Request(`http://localhost/api/clase/familias/${BRUNO}`, { method: "DELETE" }), params(BRUNO));
    const res = await getFamilies();
    const text = await res.text();
    expect(text).not.toContain(code);
    expect(JSON.parse(text)).toEqual({
      students: [
        { id: ANA, name: "Ana Alfa", hasActiveCode: true, createdAt: expect.any(String) },
        { id: BRUNO, name: SECRETS.brunoName, hasActiveCode: false, createdAt: null },
      ],
    });
  });

  it("404 si el alumno no existe y 400 si el id no es válido", async () => {
    const ghost = "22222222-3333-4444-8555-666666666666";
    expect((await postFamilyCode(new Request("http://localhost", { method: "POST" }), params(ghost))).status).toBe(404);
    expect((await postFamilyCode(new Request("http://localhost", { method: "POST" }), params("no-es-un-id"))).status).toBe(400);
    expect((await deleteFamilyCode(new Request("http://localhost", { method: "DELETE" }), params(ghost))).status).toBe(404);
  });
});

describe("límite de intentos de las familias (#198)", () => {
  it("el 11.º código equivocado en un minuto da 429, y el profesor sigue pudiendo entrar", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 12; i++) statuses.push((await enter(`ZZZZZZZZZ${i + 2}`.slice(0, 10))).status);
    expect(statuses).toEqual([...Array(10).fill(401), 429, 429]);

    // Even the right code waits: the limit never tells which one was good.
    expect((await enter(await newCode(ANA))).status).toBe(429);

    const teacher = await postProfesorEntrar(json("http://localhost/api/profesor/entrar", { codigo: "424242" }));
    expect(teacher.status).toBe(200);
  });

  it("y al revés: los fallos del profesor no bloquean a las familias", async () => {
    for (let i = 0; i < 6; i++) await postProfesorEntrar(json("http://localhost/api/profesor/entrar", { codigo: "000000" }));
    expect((await postProfesorEntrar(json("http://localhost/api/profesor/entrar", { codigo: "424242" }))).status).toBe(429);
    expect((await enter(await newCode(ANA))).status).toBe(200);
  });

  it("acertar no pone el contador a cero: una familia con su código no puede ir probando otros", async () => {
    const code = await newCode(ANA);
    for (let i = 0; i < 9; i++) await enter("ZZZZZZZZZZ");
    expect((await enter(code)).status).toBe(200);
    expect((await enter("ZZZZZZZZZZ")).status).toBe(401); // the 10th failure
    expect((await enter(code)).status).toBe(429);
  });

  it("sin código, 400 (y no cuenta como intento)", async () => {
    for (let i = 0; i < 12; i++) expect((await postEntrar(json("http://localhost/api/familia/entrar", { codigo: "  " }))).status).toBe(400);
    expect((await enter(await newCode(ANA))).status).toBe(200);
  });
});

describe("MODO_DEMO: la familia entra con el nombre del alumno (#285)", () => {
  beforeEach(() => familyLimiter.resetAll());
  afterEach(() => vi.unstubAllEnvs());
  const byName = (nombre: unknown) => postEntrar(json("http://localhost/api/familia/entrar", { nombre }));

  it("«ana» (sin mayúsculas) entra en la vista de Ana Alfa, con su acceso activo si ya lo tenía", async () => {
    vi.stubEnv("MODO_DEMO", "1");
    const code = await newCode(ANA);
    const res = await byName("ana");
    expect(res.status).toBe(200);
    const cookie = res.headers.get("set-cookie")!.split(";")[0];
    expect(cookie.startsWith(`${FAMILIA_COOKIE}=`)).toBe(true);
    const summary = await resumen(cookie);
    expect(((await summary.json()) as { student: { name: string } }).student.name).toBe("Ana Alfa");
    // Entering by name doesn't revoke the code the teacher printed.
    expect((await enter(code)).status).toBe(200);
  });

  it("sin acceso previo, crea uno; el nombre entero y sin tildes también vale", async () => {
    vi.stubEnv("MODO_DEMO", "1");
    await deleteFamilyCode(new Request(`http://localhost/api/clase/familias/${BRUNO}`, { method: "DELETE" }), params(BRUNO));
    expect((await byName("bruno  ZETA")).status).toBe(200);
  });

  it("un nombre que no es de la clase da 401; vacío, 400", async () => {
    vi.stubEnv("MODO_DEMO", "1");
    expect((await byName("Carla")).status).toBe(401);
    expect((await byName("  ")).status).toBe(400);
  });

  it("sin MODO_DEMO el nombre no sirve: hace falta el código", async () => {
    expect((await byName("ana")).status).toBe(400);
  });
});
