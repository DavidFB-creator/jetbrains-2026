import { describe, expect, it } from "vitest";
import { revealsSolution } from "@/lib/ai/tutor-filtro";
import { getExercises } from "../index";

// The reference hints are all a student sees when the AI fails (#141): the Tutor's own
// filter must let every one of them through, the third included.
describe("pistas de reserva", () => {
  it("ninguna pista da la solución según el filtro del Tutor", async () => {
    for (const exercise of await getExercises()) {
      exercise.hints.forEach((hint, i) => {
        expect(revealsSolution(hint, exercise), `${exercise.id}, pista ${i + 1}: ${hint}`).toBe(false);
      });
    }
  });
});
