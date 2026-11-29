import { beforeAll, describe, expect, it, vi } from "vitest";
import { pushTestSchema } from "@/lib/db/testing";
import { GET } from "./route";

// Outside a request, connection() has nothing to wait for.
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => {},
}));

const ANA = "0b0e7c1e-6a3f-4c55-9d2e-5f1a2b3c4d01";
const proposal = {
  category: "range_includes_end",
  title: "Calentamiento",
  type: "predict",
  statement: "¿Qué imprime?",
  code: "for i in range(3):\n    print(i)",
  expectedOutput: "0\n1\n2",
  reason: "Varios alumnos creen que range(n) incluye n.",
};

let db: Awaited<ReturnType<typeof pushTestSchema>>["db"];
let schema: Awaited<ReturnType<typeof pushTestSchema>>["schema"];
const summary = async () => (await GET()).json();

beforeAll(async () => {
  ({ db, schema } = await pushTestSchema());
});

describe("GET /api/clase/resumen", () => {
  it("con 0 alumnos responde con todo vacío", async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ students: 0, solved: 0, errors: [], perStudent: [], plan: null });
  });

  it("cuenta el error, la marca y solo enseña el calentamiento aprobado", async () => {
    await db.insert(schema.students).values({ id: ANA, name: "Ana" });
    const [a] = await db
      .insert(schema.attempts)
      .values({ studentId: ANA, exerciseId: "contar-hasta-5", answer: "x", output: "", passed: false, timedOut: false })
      .returning({ id: schema.attempts.id });
    await db.insert(schema.diagnoses).values({
      studentId: ANA,
      exerciseId: "contar-hasta-5",
      attemptId: a.id,
      category: "range_includes_end",
      confidence: 0.9,
      evidence: "…",
    });
    await db.insert(schema.teachingMarks).values({ category: "range_includes_end", explanationId: null, members: [{ studentId: ANA, exerciseIds: ["contar-hasta-5"] }] });
    await db.insert(schema.plans).values({ proposal, status: "draft" });

    const draft = await summary();
    expect(draft.students).toBe(1);
    expect(draft.errors).toEqual([
      {
        category: "range_includes_end",
        name: "Cree que `range(n)` incluye `n`",
        had: 1,
        still: 1,
        mark: { explainedAt: expect.any(String), total: 1, solved: 0 },
      },
    ]);
    expect(draft.perStudent[0]).toMatchObject({ id: ANA, error: "Cree que `range(n)` incluye `n`" });
    expect(draft.plan).toBeNull();

    await db.update(schema.plans).set({ status: "approved", teacherNotes: "Empezar por aquí" });
    expect((await summary()).plan).toEqual({
      title: "Calentamiento",
      type: "predict",
      statement: "¿Qué imprime?",
      code: proposal.code,
      teacherNotes: "Empezar por aquí",
    });
  });
});
