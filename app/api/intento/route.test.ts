import { eq } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { pushTestSchema } from "@/lib/db/testing";
import { parseExercise } from "@/lib/exercises";
import { fixRaw, parsonsRaw, predictRaw } from "@/lib/exercises/test-fixtures";
import { getStudentId } from "@/lib/session";
import { POST } from "./route";

vi.mock("@/lib/session", () => ({ getStudentId: vi.fn() }));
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
      headers: { "content-type": "application/json" },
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

  it("fix: guarda el intento con el passed del cliente y devuelve diagnosis null", async () => {
    const res = await post(attempt({ passed: false }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toEqual({ attemptId: expect.any(Number), passed: false, diagnosis: null });

    const [row] = await db.select().from(schema.attempts).where(eq(schema.attempts.id, json.attemptId));
    expect(row).toMatchObject({ studentId: STUDENT_ID, exerciseId: fixRaw.id, passed: false, timedOut: false });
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
