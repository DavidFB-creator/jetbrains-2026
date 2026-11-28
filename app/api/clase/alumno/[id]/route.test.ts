import { beforeAll, describe, expect, it, vi } from "vitest";
import { pushTestSchema } from "@/lib/db/testing";
import { GET } from "./route";

// Outside a request, connection() has nothing to wait for.
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => {},
}));
vi.mock("@/lib/exercises", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/exercises")>()),
  getExercises: vi.fn(async () => [
    { id: "e1", title: "Contar hasta 5" },
    { id: "e2", title: "Cuenta atrás" },
  ]),
  getMisconceptions: vi.fn(async () => [
    { id: "range_includes_end", name: "Cree que range(n) incluye n", description: "…", example: "…" },
    { id: "off_by_one", name: "Se pasa o se queda corto por uno", description: "…", example: "…" },
  ]),
}));

const ANA = "0b0e7c1e-6a3f-4c55-9d2e-5f1a2b3c4d5e";
const get = (id: string) =>
  GET(new Request(`http://localhost/api/clase/alumno/${id}`), { params: Promise.resolve({ id }) });

beforeAll(async () => {
  const { db, schema } = await pushTestSchema();
  await db.insert(schema.students).values({ id: ANA, name: "Ana" });
  const [a] = await db
    .insert(schema.attempts)
    .values({ studentId: ANA, exerciseId: "e1", answer: "for i in range(1, 5):", output: "", passed: false, timedOut: false })
    .returning({ id: schema.attempts.id });
  // A diagnosis after the attempt, then a sharper one after talking to the Tutor.
  await db.insert(schema.diagnoses).values([
    { studentId: ANA, exerciseId: "e1", attemptId: a.id, category: "off_by_one", confidence: 0.6, evidence: "Usa range(1, 5)." },
    { studentId: ANA, exerciseId: "e1", attemptId: null, category: "range_includes_end", confidence: 0.9, evidence: "Dice que llega al 5." },
  ]);
  await db.insert(schema.tutorMessages).values([
    { studentId: ANA, exerciseId: "e1", role: "student", text: "Pensaba que llegaba al 5" },
    { studentId: ANA, exerciseId: "e1", role: "tutor", text: "¿Qué número imprime al final?", hintLevel: 1 },
  ]);
});

describe("GET /api/clase/alumno/[id]", () => {
  it("devuelve la ficha con la evolución de diagnósticos en orden", async () => {
    const res = await get(ANA);
    expect(res.status).toBe(200);
    const file = await res.json();
    expect(file.student).toEqual({ id: ANA, name: "Ana" });
    expect(file.exercises.map((e: { id: string }) => e.id)).toEqual(["e1", "e2"]);
    expect(file.exercises[0]).toMatchObject({
      state: "in_progress",
      attempts: 1,
      lastAnswer: "for i in range(1, 5):",
      diagnoses: [
        { category: "off_by_one", name: "Se pasa o se queda corto por uno", confidence: 0.6, source: "attempt" },
        { category: "range_includes_end", name: "Cree que range(n) incluye n", confidence: 0.9, source: "tutor" },
      ],
      messages: [
        { role: "student", text: "Pensaba que llegaba al 5" },
        { role: "tutor", text: "¿Qué número imprime al final?" },
      ],
    });
  });

  it("400 con un id que no es un uuid y 404 si el alumno no existe", async () => {
    const bad = await get("no-es-un-id");
    expect(bad.status).toBe(400);
    expect(await bad.json()).toEqual({ error: expect.any(String) });
    expect((await get("11111111-2222-4333-8444-555555555555")).status).toBe(404);
  });
});
