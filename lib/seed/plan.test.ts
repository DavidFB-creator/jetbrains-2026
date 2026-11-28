import { describe, expect, it } from "vitest";
import { getExercises } from "@/lib/exercises";
import attempts from "./attempts.json";
import { correctAnswer, planClass, type SeedExercise } from "./plan";

const load = async () => (await getExercises()) as SeedExercise[];

describe("planClass", () => {
  it("con --speed 10 la clase de 20 termina en menos de un minuto", async () => {
    const plans = planClass(await load(), attempts, { students: 20, speed: 10, seed: 1 });
    expect(plans).toHaveLength(20);
    // Students run in parallel: what counts is the slowest one.
    const longest = Math.max(...plans.map((p) => p.actions.reduce((sum, a) => sum + a.delayMs, 0)));
    expect(longest).toBeLessThan(60_000);
  });

  it("forma grupos claros: el más grande es «range incluye el final»", async () => {
    const plans = planClass(await load(), attempts, { students: 20, speed: 1, seed: 1 });
    const failedBy = new Map<string, number>();
    for (const plan of plans) {
      if (plan.misconception && plan.actions.some((a) => a.kind === "attempt" && !a.passed)) {
        failedBy.set(plan.misconception, (failedBy.get(plan.misconception) ?? 0) + 1);
      }
    }
    const sizes = [...failedBy.entries()].sort((a, b) => b[1] - a[1]);
    expect(sizes[0]).toEqual(["range_includes_end", 6]);
    expect(failedBy.get("accumulator_reset")).toBeGreaterThanOrEqual(3);
  });

  it("solo usa intentos erróneos del error de cada alumno y resuelve con la respuesta correcta", async () => {
    const exercises = await load();
    for (const plan of planClass(exercises, attempts, { students: 20, speed: 1, seed: 1 })) {
      for (const action of plan.actions) {
        if (action.kind !== "attempt") continue;
        if (action.passed) {
          expect(action.answer).toBe(correctAnswer(exercises.find((e) => e.id === action.exerciseId)!));
        } else {
          expect(attempts).toContainEqual(
            expect.objectContaining({ exerciseId: action.exerciseId, answer: action.answer, expectedCategory: plan.misconception }),
          );
        }
      }
    }
  });

  it("hay alumnos sobrados que lo resuelven todo y alumnos atascados en al menos 2 ejercicios", async () => {
    const plans = planClass(await load(), attempts, { students: 20, speed: 1, seed: 1 });
    const ahead = plans.filter((p) => p.misconception === null);
    expect(ahead.length).toBeGreaterThanOrEqual(2);
    for (const p of ahead) expect(p.actions.every((a) => a.kind === "attempt" && a.passed)).toBe(true);
    const stuck = plans.filter((p) => p.stuck);
    expect(stuck.length).toBeGreaterThanOrEqual(2);
    // The panel marks an exercise as stuck with 3 failed attempts, and a student needs support with 2 of them.
    for (const p of stuck) {
      const failed = new Map<string, number>();
      for (const a of p.actions) if (a.kind === "attempt" && !a.passed) failed.set(a.exerciseId, (failed.get(a.exerciseId) ?? 0) + 1);
      const stuckIn = [...failed].filter(([id, n]) => n >= 3 && !p.actions.some((a) => a.kind === "attempt" && a.exerciseId === id && a.passed));
      expect(stuckIn.length, p.name).toBeGreaterThanOrEqual(2);
    }
  });

  it("la misma semilla da la misma clase", async () => {
    const exercises = await load();
    const options = { students: 20, speed: 1, seed: 7 };
    expect(planClass(exercises, attempts, options)).toEqual(planClass(exercises, attempts, options));
  });
});
