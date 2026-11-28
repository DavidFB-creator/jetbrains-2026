import { describe, expect, it } from "vitest";
import { MISCONCEPTION_IDS } from "@/lib/types";
import { getExercises, getMisconceptions, toPublic } from "../index";

// The real content (not fixtures) must load with the core loader and cover the plan.
describe("contenido de lib/exercises/data", () => {
  it("errores.json tiene exactamente la lista cerrada de errores típicos", async () => {
    const misconceptions = await getMisconceptions();
    expect(misconceptions.map((m) => m.id).sort()).toEqual([...MISCONCEPTION_IDS].sort());
  });

  it("hay entre 6 y 8 ejercicios válidos que mezclan los tres tipos y cubren los 6 errores", async () => {
    const exercises = await getExercises();
    expect(exercises.length).toBeGreaterThanOrEqual(6);
    expect(exercises.length).toBeLessThanOrEqual(8);
    expect(new Set(exercises.map((e) => e.type))).toEqual(new Set(["fix", "predict", "parsons"]));
    expect(new Set(exercises.map((e) => e.targetMisconception))).toEqual(new Set(MISCONCEPTION_IDS));
  });

  it("ninguna pista de un fix contiene una línea corregida", async () => {
    for (const exercise of await getExercises()) {
      if (exercise.type !== "fix") continue;
      const buggy = new Set(exercise.code.split("\n").map((l) => l.trim()));
      const fixedLines = exercise.solution
        .split("\n")
        .map((l) => l.trim())
        .filter((l) => l && !buggy.has(l));
      for (const hint of exercise.hints) {
        for (const line of fixedLines) expect(hint, exercise.id).not.toContain(line);
      }
    }
  });

  it("la versión pública no filtra la solución ni las pistas", async () => {
    for (const exercise of await getExercises()) {
      const json = JSON.stringify(toPublic(exercise));
      expect(json).not.toContain('"solution"');
      expect(json).not.toContain('"hints"');
      if (exercise.type === "fix") expect(json).not.toContain(JSON.stringify(exercise.solution));
    }
  });
});
