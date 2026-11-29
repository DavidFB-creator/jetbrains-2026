import { beforeAll, describe, expect, it, vi } from "vitest";
import { pushTestSchema } from "@/lib/db/testing";
import { getClassMap } from "@/lib/clase/datos";
import { getExercises } from "@/lib/exercises";
import { GET } from "./route";

// Outside a request, connection() has nothing to wait for.
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => {},
}));

const ANA = "0b0e7c1e-6a3f-4c55-9d2e-5f1a2b3c4d01";
let db: Awaited<ReturnType<typeof pushTestSchema>>["db"];
let schema: Awaited<ReturnType<typeof pushTestSchema>>["schema"];
let exerciseId: string;
const list = async () => (await (await GET()).json()).students;

beforeAll(async () => {
  ({ db, schema } = await pushTestSchema());
  exerciseId = (await getExercises())[0].id;
});

describe("GET /api/clase/atascados", () => {
  it("sin alumnos, la lista está vacía", async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ students: [] });
  });

  it("un alumno con 3 fallos sale con su diagnóstico, y sale de la lista al escribir al Tutor", async () => {
    await db.insert(schema.students).values({ id: ANA, name: "Ana" });
    const rows = await db
      .insert(schema.attempts)
      .values(
        [1, 2, 3].map(() => ({ studentId: ANA, exerciseId, answer: "x", output: "", passed: false, timedOut: false })),
      )
      .returning({ id: schema.attempts.id });
    await db.insert(schema.diagnoses).values({
      studentId: ANA,
      exerciseId,
      attemptId: rows[2].id,
      category: "range_includes_end",
      confidence: 0.9,
      evidence: "…",
    });

    expect(await list()).toEqual([
      {
        student: { id: ANA, name: "Ana" },
        exercises: [
          {
            exerciseId,
            title: expect.any(String),
            stuckSince: expect.any(String),
            diagnosis: "Cree que `range(n)` incluye `n`",
          },
        ],
      },
    ]);

    await db
      .insert(schema.tutorMessages)
      .values({ studentId: ANA, exerciseId, role: "student", text: "No sé qué pasa" });
    expect(await list()).toEqual([]);
  });

  it("un ejercicio a medias de hace 20 min está atascado en el mapa, pero no sale en el aviso", async () => {
    const BEA = "0b0e7c1e-6a3f-4c55-9d2e-5f1a2b3c4d02";
    await db.insert(schema.students).values({ id: BEA, name: "Bea" });
    await db.insert(schema.attempts).values({
      studentId: BEA,
      exerciseId,
      answer: "x",
      output: "",
      passed: false,
      timedOut: false,
      createdAt: new Date(Date.now() - 20 * 60_000),
    });
    const map = await getClassMap();
    expect(map.cells.find((c) => c.studentId === BEA && c.exerciseId === exerciseId)?.state).toBe("stuck");
    expect(await list()).toEqual([]);
  });
});
