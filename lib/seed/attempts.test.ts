import { describe, expect, it } from "vitest";
import { getExercises } from "@/lib/exercises";
import { MISCONCEPTION_IDS } from "@/lib/types";
import attempts from "./attempts.json";

const MIN_PER_CATEGORY = 5;
const lineCounts = (code: string) =>
  code
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .sort();

describe("lib/seed/attempts.json", () => {
  it("cada intento tiene la forma { exerciseId, answer, studentMessage, expectedCategory }", () => {
    for (const attempt of attempts) {
      expect(Object.keys(attempt).sort()).toEqual(["answer", "exerciseId", "expectedCategory", "studentMessage"]);
      expect(attempt.answer.trim()).not.toBe("");
      expect(typeof attempt.studentMessage).toBe("string");
    }
  });

  it("todos los exerciseId existen", async () => {
    const ids = new Set((await getExercises()).map((e) => e.id));
    for (const attempt of attempts) expect(ids, attempt.exerciseId).toContain(attempt.exerciseId);
  });

  it(`cubre los 6 errores típicos con al menos ${MIN_PER_CATEGORY} intentos cada uno`, () => {
    for (const id of MISCONCEPTION_IDS) {
      expect(attempts.filter((a) => a.expectedCategory === id).length, id).toBeGreaterThanOrEqual(MIN_PER_CATEGORY);
    }
    for (const attempt of attempts) expect(MISCONCEPTION_IDS).toContain(attempt.expectedCategory);
  });

  it("en parsons la respuesta solo reordena las líneas del ejercicio", async () => {
    const exercises = await getExercises();
    for (const attempt of attempts) {
      const exercise = exercises.find((e) => e.id === attempt.exerciseId);
      if (exercise?.type !== "parsons") continue;
      expect(lineCounts(attempt.answer), attempt.answer).toEqual(lineCounts(exercise.code));
    }
  });

  it("en predict la predicción no es la salida correcta", async () => {
    const exercises = await getExercises();
    for (const attempt of attempts) {
      const exercise = exercises.find((e) => e.id === attempt.exerciseId);
      if (exercise?.type !== "predict") continue;
      expect(attempt.answer.trimEnd()).not.toBe(exercise.expectedOutput.trimEnd());
    }
  });
});
