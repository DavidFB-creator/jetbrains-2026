import { beforeAll, describe, expect, it, vi } from "vitest";
import { pushTestSchema } from "@/lib/db/testing";
import { getExercises } from "@/lib/exercises";
import { GET } from "./route";

// Outside a request, connection() has nothing to wait for.
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => {},
}));

const ANA = "0b0e7c1e-6a3f-4c55-9d2e-5f1a2b3c4d01";
const BEA = "0b0e7c1e-6a3f-4c55-9d2e-5f1a2b3c4d02";
let db: Awaited<ReturnType<typeof pushTestSchema>>["db"];
let schema: Awaited<ReturnType<typeof pushTestSchema>>["schema"];
let exercise: { id: string; expectedOutput: string; type: string };
const call = (id: string) => GET(new Request("http://localhost"), { params: Promise.resolve({ id }) });

beforeAll(async () => {
  ({ db, schema } = await pushTestSchema());
  const all = await getExercises();
  exercise = all.find((e) => e.type === "fix")!;
  await db.insert(schema.students).values([
    { id: ANA, name: "Ana" },
    { id: BEA, name: "Bea" },
  ]);
  await db.insert(schema.attempts).values([
    {
      studentId: ANA,
      exerciseId: exercise.id,
      answer: "a",
      output: exercise.expectedOutput,
      passed: true,
      timedOut: false,
    },
    { studentId: BEA, exerciseId: exercise.id, answer: "b", output: "algo distinto\n", passed: false, timedOut: false },
  ]);
});

describe("GET /api/clase/ejercicio/[id]", () => {
  it("cifras y grupos de salida del ejercicio, con la correcta marcada", async () => {
    const res = await call(exercise.id);
    expect(res.status).toBe(200);
    const view = await res.json();
    expect(view.counts).toMatchObject({ solved: 1, in_progress: 1 });
    expect(
      view.groups.map((g: { correct: boolean; students: { name: string }[] }) => [
        g.correct,
        g.students.map((s) => s.name),
      ]),
    ).toEqual([
      [true, ["Ana"]],
      [false, ["Bea"]],
    ]);
  });

  it("400 con un id raro y 404 si el ejercicio no existe", async () => {
    expect((await call("../../etc")).status).toBe(400);
    expect((await call("no-existe")).status).toBe(404);
  });
});
