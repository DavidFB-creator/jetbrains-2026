import { describe, expect, it, vi } from "vitest";
import { getExercises, parseExercise } from "@/lib/exercises";
import { fixRaw, hints, parsonsRaw, predictRaw } from "@/lib/exercises/test-fixtures";
import { GET } from "./route";

vi.mock("@/lib/exercises", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/exercises")>();
  return { ...original, getExercises: vi.fn() };
});

describe("GET /api/ejercicios", () => {
  it("devuelve los ejercicios públicos, sin solución ni pistas", async () => {
    vi.mocked(getExercises).mockResolvedValue([fixRaw, predictRaw, parsonsRaw].map((raw) => parseExercise(raw)));
    const res = await GET();
    expect(res.status).toBe(200);

    const text = await res.text();
    for (const secret of ["solution", "hints", "targetMisconception", fixRaw.solution, ...hints]) {
      expect(text).not.toContain(JSON.stringify(secret).slice(1, -1));
    }

    const { exercises } = JSON.parse(text);
    expect(exercises.map((e: { id: string }) => e.id)).toEqual([fixRaw.id, predictRaw.id, parsonsRaw.id]);
    expect(exercises[1]).not.toHaveProperty("expectedOutput"); // predict
    expect(exercises[2]).toHaveProperty("lines"); // parsons
    expect(exercises[2]).not.toHaveProperty("code");
  });

  it("devuelve una lista vacía si aún no hay contenido", async () => {
    vi.mocked(getExercises).mockResolvedValue([]);
    expect(await (await GET()).json()).toEqual({ exercises: [] });
  });

  it("500 con un mensaje en castellano si el contenido está mal", async () => {
    vi.mocked(getExercises).mockRejectedValue(new Error("roto.json no es un ejercicio válido"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await GET();
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: expect.any(String) });
  });
});
