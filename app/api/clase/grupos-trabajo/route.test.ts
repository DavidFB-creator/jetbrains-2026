import { beforeAll, describe, expect, it, vi } from "vitest";
import { pushTestSchema } from "@/lib/db/testing";
import { getExercises } from "@/lib/exercises";
import { GET } from "./route";

// Outside a request, connection() has nothing to wait for.
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => {},
}));

const ids = {
  marta: "0b0e7c1e-6a3f-4c55-9d2e-5f1a2b3c4d01",
  hugo: "0b0e7c1e-6a3f-4c55-9d2e-5f1a2b3c4d02",
  elena: "0b0e7c1e-6a3f-4c55-9d2e-5f1a2b3c4d03",
};
const call = (query = "") => GET(new Request(`http://localhost/api/clase/grupos-trabajo${query}`));

beforeAll(async () => {
  const { db, schema } = await pushTestSchema();
  const exercise = (await getExercises()).find((e) => e.type === "fix")!;
  await db.insert(schema.students).values([
    { id: ids.marta, name: "Marta" },
    { id: ids.hugo, name: "Hugo" },
    { id: ids.elena, name: "Elena" },
  ]);
  await db.insert(schema.attempts).values([
    { studentId: ids.marta, exerciseId: exercise.id, answer: "a", output: exercise.expectedOutput, passed: true, timedOut: false },
    { studentId: ids.hugo, exerciseId: exercise.id, answer: "b", output: "mal\n", passed: false, timedOut: false },
    { studentId: ids.elena, exerciseId: exercise.id, answer: "c", output: "mal\n", passed: false, timedOut: false },
  ]);
  const attempts = await db.select({ id: schema.attempts.id, studentId: schema.attempts.studentId }).from(schema.attempts);
  const attemptOf = (id: string) => attempts.find((a) => a.studentId === id)!.id;
  await db.insert(schema.diagnoses).values(
    [ids.hugo, ids.elena].map((studentId) => ({
      studentId,
      exerciseId: exercise.id,
      attemptId: attemptOf(studentId),
      category: "range_includes_end" as const,
      confidence: 0.95,
      evidence: "usa range(5) para llegar a 5",
      source: "attempt" as const,
    })),
  );
});

describe("GET /api/clase/grupos-trabajo", () => {
  it("un grupo con quien lo ha resuelto y quien tiene el error, con alumnitos y la nota para el profesor", async () => {
    const res = await call("?semilla=42");
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.seed).toBe(42);
    expect(body.groups).toHaveLength(1);
    const [group] = body.groups;
    expect(group.members.map((m: { name: string }) => m.name)).toEqual(["Elena", "Hugo", "Marta"]);
    expect(group.members.every((m: { appearance?: { color?: string } }) => typeof m.appearance?.color === "string")).toBe(true);
    expect(group.note).toMatch(/^Marta ya lo ha resuelto\. Elena y Hugo tienen este error: «.+»\.$/);
  });

  it("la misma semilla da los mismos grupos; sin semilla, elige una", async () => {
    expect(await (await call("?semilla=7")).json()).toEqual(await (await call("?semilla=7")).json());
    const body = await (await call("?semilla=no")).json();
    expect(Number.isInteger(body.seed)).toBe(true);
  });

  it("con ?tamano=2, parejas; el que sobraría solo va al grupo anterior (#305)", async () => {
    const body = await (await call("?semilla=3&tamano=2")).json();
    expect(body.size).toBe(2);
    // Marta with Elena or Hugo; the third joins them: never a group of 1.
    expect(body.groups.map((g: { members: unknown[] }) => g.members.length)).toEqual([3]);
  });

  it("un tamaño que no vale se queda en 3", async () => {
    for (const raw of ["9", "1", "x"]) expect((await (await call(`?semilla=3&tamano=${raw}`)).json()).size).toBe(3);
    expect((await (await call("?semilla=3")).json()).size).toBe(3);
  });
});
