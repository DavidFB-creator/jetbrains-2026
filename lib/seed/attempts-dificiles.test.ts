import { describe, expect, it } from "vitest";
import { getExercises } from "@/lib/exercises";
import { MISCONCEPTION_IDS } from "@/lib/types";
import hard from "./attempts-dificiles.json";

describe("lib/seed/attempts-dificiles.json", () => {
  it("hay al menos 10 casos, ambiguos y que no son ningún error típico", () => {
    expect(hard.length).toBeGreaterThanOrEqual(10);
    expect(hard.some((a) => a.acceptedCategories.length === 2)).toBe(true);
    expect(hard.some((a) => a.acceptedCategories.join() === "other")).toBe(true);
  });

  it("cada caso acepta [\"other\"] o 1–2 errores típicos, y su ejercicio existe", async () => {
    const ids = new Set((await getExercises()).map((e) => e.id));
    for (const attempt of hard) {
      expect(ids).toContain(attempt.exerciseId);
      if (attempt.acceptedCategories.join() === "other") continue;
      expect(attempt.acceptedCategories.length).toBeLessThanOrEqual(2);
      for (const c of attempt.acceptedCategories) expect(MISCONCEPTION_IDS).toContain(c);
    }
  });
});
