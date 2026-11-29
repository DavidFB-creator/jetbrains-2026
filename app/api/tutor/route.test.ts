import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { pushTestSchema } from "@/lib/db/testing";
import { getBanco } from "@/lib/exercises/banco";
import { fixRaw, hints } from "@/lib/exercises/test-fixtures";
import { getStudentId } from "@/lib/session";
import { POST } from "./route";

vi.mock("@/lib/session", () => ({ getStudentId: vi.fn() }));
vi.mock("@/lib/exercises", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/exercises")>();
  const { fixRaw } = await import("@/lib/exercises/test-fixtures");
  const exercise = original.parseExercise(fixRaw);
  return {
    ...original,
    getExercise: vi.fn(async (id: string) => (id === exercise.id ? exercise : undefined)),
    getMisconceptions: vi.fn(async () => []),
  };
});
// Without OPENAI_API_KEY the diagnoser returns null and the Tutor falls back to the reference hints.
vi.mock("@/lib/ai/diagnosticador", () => ({ diagnoseStudent: vi.fn(async () => null) }));

const STUDENT_ID = "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
let db: Awaited<ReturnType<typeof pushTestSchema>>["db"];
let schema: Awaited<ReturnType<typeof pushTestSchema>>["schema"];

const post = (body: unknown) =>
  POST(
    new Request("http://localhost/api/tutor", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: "idioma=es" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

beforeAll(async () => {
  vi.stubEnv("OPENAI_API_KEY", "");
  ({ db, schema } = await pushTestSchema());
  await db.insert(schema.students).values({ id: STUDENT_ID, name: "Ana" });
});

beforeEach(() => {
  vi.mocked(getStudentId).mockResolvedValue(STUDENT_ID);
});

describe("POST /api/tutor", () => {
  it("401 without the studentId cookie", async () => {
    vi.mocked(getStudentId).mockResolvedValue(null);
    const response = await post({ exerciseId: fixRaw.id, message: "hola" });
    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toHaveProperty("error");
  });

  it("400 with an empty message, a message too long or an unknown exercise", async () => {
    expect((await post({ exerciseId: fixRaw.id, message: "   " })).status).toBe(400);
    const tooLong = await post({ exerciseId: fixRaw.id, message: "a".repeat(1001) });
    expect(tooLong.status).toBe(400);
    await expect(tooLong.json()).resolves.toEqual({ error: "El mensaje puede tener como mucho 1000 caracteres." });
    const unknown = await post({ exerciseId: "no-existe", message: "hola" });
    await expect(unknown.json()).resolves.toEqual({ error: "Ese ejercicio no existe." });
    expect((await post("no es json")).status).toBe(400);
  });

  it("a reto of the bank (#262) gets an answer too, with its own hints", async () => {
    const [reto] = await getBanco();
    const response = await post({ exerciseId: reto.id, message: "no lo entiendo" });
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ reply: reto.hints[0], hintLevel: 1 });
    await db.delete(schema.tutorMessages);
  });

  it("answers with the reference hint when the AI is not configured, and saves the conversation", async () => {
    const response = await post({ exerciseId: fixRaw.id, message: "¿por qué no sale el 5?" });
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ reply: hints[0], hintLevel: 1 });

    // No failed attempt yet: no opening question is saved.
    const rows = await db.select().from(schema.tutorMessages);
    expect(rows.map((row) => [row.role, row.text])).toEqual([
      ["student", "¿por qué no sale el 5?"],
      ["tutor", hints[0]],
    ]);
  });
});
