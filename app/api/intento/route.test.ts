import { eq } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { diagnoseStudent } from "@/lib/ai/diagnosticador";
import { pushTestSchema } from "@/lib/db/testing";
import { parseExercise } from "@/lib/exercises";
import { getBanco } from "@/lib/exercises/banco";
import { fixRaw, parsonsRaw, predictRaw } from "@/lib/exercises/test-fixtures";
import { getStudentId } from "@/lib/session";
import { POST } from "./route";

vi.mock("@/lib/session", () => ({ getStudentId: vi.fn() }));
vi.mock("@/lib/ai/diagnosticador", () => ({ diagnoseStudent: vi.fn() }));
vi.mock("@/lib/exercises", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/exercises")>();
  const { fixRaw, parsonsRaw, predictRaw } = await import("@/lib/exercises/test-fixtures");
  const exercises = [fixRaw, predictRaw, parsonsRaw].map((raw) => original.parseExercise(raw));
  return { ...original, getExercise: vi.fn(async (id: string) => exercises.find((e) => e.id === id)) };
});

const STUDENT_ID = "0b0e7c1e-6a3f-4c55-9d2e-5f1a2b3c4d5e";
let db: Awaited<ReturnType<typeof pushTestSchema>>["db"];
let schema: Awaited<ReturnType<typeof pushTestSchema>>["schema"];

const post = (body: unknown) =>
  POST(
    new Request("http://localhost/api/intento", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: "idioma=es" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

const attempt = (overrides: Record<string, unknown> = {}) => ({
  exerciseId: fixRaw.id,
  answer: fixRaw.code,
  output: "1\n2\n3\n4\n",
  passed: false,
  timedOut: false,
  ...overrides,
});

beforeAll(async () => {
  ({ db, schema } = await pushTestSchema());
  await db.insert(schema.students).values({ id: STUDENT_ID, name: "Ana" });
});

beforeEach(() => {
  vi.mocked(getStudentId).mockResolvedValue(STUDENT_ID);
  vi.mocked(diagnoseStudent).mockReset().mockResolvedValue(null); // like having no OpenAI key
});

describe("POST /api/intento", () => {
  it("401 sin la cookie studentId", async () => {
    vi.mocked(getStudentId).mockResolvedValue(null);
    const res = await post(attempt());
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: expect.any(String) });
  });

  it("401 si la cookie es de un alumno que no existe", async () => {
    vi.mocked(getStudentId).mockResolvedValue("11111111-2222-4333-8444-555555555555");
    expect((await post(attempt())).status).toBe(401);
  });

  it.each([
    ["JSON roto", "{ no es json"],
    ["sin answer", attempt({ answer: undefined })],
    ["passed no es booleano", attempt({ passed: "sí" })],
    ["exerciseId vacío", attempt({ exerciseId: "" })],
    ["ejercicio que no existe", attempt({ exerciseId: "no-existe" })],
  ])("400 con un cuerpo no válido: %s", async (_, body) => {
    const res = await post(body);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: expect.any(String) });
  });

  it("fix: guarda el intento con el passed del cliente y responde { attemptId, passed }", async () => {
    const res = await post(attempt({ passed: false }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toEqual({ attemptId: expect.any(Number), passed: false });

    const [row] = await db.select().from(schema.attempts).where(eq(schema.attempts.id, json.attemptId));
    expect(row).toMatchObject({ studentId: STUDENT_ID, exerciseId: fixRaw.id, passed: false, timedOut: false });
  });

  it("un reto del banco (#262) se guarda igual, con su id; uno inventado da 400", async () => {
    const [reto] = await getBanco();
    const res = await post(attempt({ exerciseId: reto.id, answer: reto.code, passed: false }));
    expect(res.status).toBe(200);
    const json = await res.json();
    const [row] = await db.select().from(schema.attempts).where(eq(schema.attempts.id, json.attemptId));
    expect(row).toMatchObject({ studentId: STUDENT_ID, exerciseId: reto.id, passed: false });
    // With the language of the request (#272): its sentence for the teacher goes in it.
    expect(diagnoseStudent).toHaveBeenCalledWith(STUDENT_ID, reto.id, json.attemptId, "es");

    expect((await post(attempt({ exerciseId: "reto-inventado" }))).status).toBe(400);
  });

  it("parsons: también usa el passed del cliente", async () => {
    const json = await (await post(attempt({ exerciseId: parsonsRaw.id, passed: true, output: "6\n" }))).json();
    expect(json.passed).toBe(true);
  });

  it("predict: el servidor calcula passed e ignora espacios del final", async () => {
    const ok = await (await post(attempt({ exerciseId: predictRaw.id, answer: "0\n1  \n2\n\n", passed: false }))).json();
    expect(ok.passed).toBe(true);

    const ko = await (await post(attempt({ exerciseId: predictRaw.id, answer: "1\n2\n3", passed: true }))).json();
    expect(ko.passed).toBe(false);
  });

  it("un intento fallido se diagnostica con su attemptId, pero el diagnóstico no va al navegador", async () => {
    const diagnosis = { category: "range_includes_end", confidence: 0.8, evidence: "Usa range(1, 5)." } as const;
    vi.mocked(diagnoseStudent).mockResolvedValueOnce(diagnosis);

    const res = await post(attempt({ passed: false }));
    const text = await res.text();
    const json = JSON.parse(text);
    expect(diagnoseStudent).toHaveBeenCalledWith(STUDENT_ID, fixRaw.id, json.attemptId, "es");
    expect(json).toEqual({ attemptId: expect.any(Number), passed: false });
    for (const leak of ["diagnosis", "range_includes_end", "Usa range(1, 5)."]) expect(text).not.toContain(leak);
  });

  it("espera al Diagnosticador antes de responder (el Tutor lo lee justo después)", async () => {
    let saved = false;
    vi.mocked(diagnoseStudent).mockImplementationOnce(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      saved = true;
      return null;
    });
    await post(attempt({ passed: false }));
    expect(saved).toBe(true);
  });

  it("un intento correcto no llama al Diagnosticador", async () => {
    const json = await (await post(attempt({ passed: true, output: "1\n2\n3\n4\n5\n" }))).json();
    expect(json).toEqual({ attemptId: expect.any(Number), passed: true });
    expect(diagnoseStudent).not.toHaveBeenCalled();
  });

  it("sin diagnóstico (sin IA o si OpenAI falla) el intento se guarda igual", async () => {
    const json = await (await post(attempt({ passed: false }))).json();
    expect(json).toEqual({ attemptId: expect.any(Number), passed: false });
    const [row] = await db.select().from(schema.attempts).where(eq(schema.attempts.id, json.attemptId));
    expect(row).toBeDefined();
  });

  it("ninguna respuesta incluye la solución ni las pistas", async () => {
    const fix = parseExercise(fixRaw);
    for (const body of [attempt(), attempt({ exerciseId: predictRaw.id }), "{"]) {
      const text = await (await post(body)).text();
      expect(text).not.toContain("solution");
      expect(text).not.toContain("hints");
      if (fix.type === "fix") expect(text).not.toContain(fix.solution);
    }
  });
});
