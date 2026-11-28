import { describe, expect, it } from "vitest";
import { buildClassGroups, type GroupDiagnosis, type PassedAttempt } from "@/lib/clase/grupos";
import { getExercises, getMisconceptions } from "@/lib/exercises";
import type { Misconception, MisconceptionId } from "@/lib/types";
import attempts from "./attempts.json";
import hard from "./attempts-dificiles.json";
import { correctAnswer, GUION, planClass, type SeedExercise, type StudentPlan } from "./plan";

const load = async () => (await getExercises()) as SeedExercise[];

/** What the panel would get if the Diagnosticador labels every wrong try with the student's error. */
function simulateDiagnoses(plans: StudentPlan[], misconceptions: Misconception[]) {
  const diagnoses: GroupDiagnosis[] = [];
  const passedAttempts: PassedAttempt[] = [];
  let id = 0;
  plans.forEach((plan, i) => {
    const studentId = `s${i}`;
    for (const action of plan.actions) {
      if (action.kind !== "attempt") continue;
      const attemptId = ++id;
      const createdAt = new Date(attemptId);
      if (action.passed) passedAttempts.push({ id: attemptId, studentId, exerciseId: action.exerciseId, createdAt });
      else
        diagnoses.push({
          id: attemptId,
          attemptId,
          studentId,
          studentName: plan.name,
          exerciseId: action.exerciseId,
          createdAt,
          answer: action.answer,
          category: plan.misconception as MisconceptionId,
          confidence: 0.95,
          evidence: "",
        });
    }
  });
  return { diagnoses, misconceptions, passedAttempts };
}

describe("planClass", () => {
  it("con --speed 10 la clase de 20 termina en menos de un minuto", async () => {
    const plans = planClass(await load(), attempts, { students: 20, speed: 10, seed: 1 });
    expect(plans).toHaveLength(21); // 20 + the scripted student
    // Students run in parallel: what counts is the slowest one.
    const longest = Math.max(...plans.map((p) => p.actions.reduce((sum, a) => sum + a.delayMs, 0)));
    expect(longest).toBeLessThan(60_000);
  });

  it("al terminar quedan grupos grandes en el panel: 6 · 4 · 3", async () => {
    const plans = planClass(await load(), attempts, { students: 20, speed: 10, seed: 1 });
    const groups = buildClassGroups(simulateDiagnoses(plans, await getMisconceptions()));
    const sizes = Object.fromEntries(groups.map((g) => [g.category, g.students.length]));
    expect(sizes).toMatchObject({ range_includes_end: 6, accumulator_reset: 4, indentation_scope: 3 });
    expect(groups[0].category).toBe("range_includes_end");
  });

  it("cada alumno con un error deja pendiente un ejercicio, con menos de 3 fallos si no está atascado", async () => {
    for (const plan of planClass(await load(), attempts, { students: 20, speed: 1, seed: 1 })) {
      if (plan.misconception === null || plan.stuck || plan.scripted) continue;
      const failed = new Map<string, number>();
      const solved = new Set<string>();
      for (const a of plan.actions) {
        if (a.kind !== "attempt") continue;
        if (a.passed) solved.add(a.exerciseId);
        else failed.set(a.exerciseId, (failed.get(a.exerciseId) ?? 0) + 1);
      }
      const pending = [...failed].filter(([id]) => !solved.has(id));
      expect(pending, plan.name).toHaveLength(1);
      expect(pending[0][1], plan.name).toBeLessThan(3);
    }
  });

  it("solo usa intentos erróneos del error de cada alumno y resuelve con la respuesta correcta", async () => {
    const exercises = await load();
    for (const plan of planClass(exercises, attempts, { students: 20, speed: 1, seed: 1 })) {
      if (plan.scripted) continue; // covered by its own test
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

describe("alumno guion (Hugo Medina)", () => {
  it("siempre está, con el mismo nombre, sea cual sea la semilla o el tamaño de la clase", async () => {
    const exercises = await load();
    for (const options of [
      { students: 20, speed: 10, seed: 1 },
      { students: 5, speed: 1, seed: 42 },
    ]) {
      const plans = planClass(exercises, attempts, options);
      expect(plans.filter((p) => p.scripted).map((p) => p.name)).toEqual([GUION.name]);
      expect(plans.filter((p) => p.name.startsWith("Hugo"))).toHaveLength(1);
    }
  });

  it("falla la cuenta atrás con el intento ambiguo, escribe al Tutor siempre y luego lo resuelve", async () => {
    const exercises = await load();
    const hugo = planClass(exercises, attempts, { students: 20, speed: 1, seed: 1 }).find((p) => p.scripted)!;
    const onExercise = hugo.actions.filter((a) => a.exerciseId === GUION.exerciseId);
    expect(onExercise.map((a) => a.kind)).toEqual(["attempt", "tutor", "attempt"]);
    expect(onExercise[0]).toMatchObject({ answer: GUION.answer, passed: false });
    expect(onExercise[1]).toMatchObject({ message: GUION.message, always: true });
    const cuentaAtras = exercises.find((e) => e.id === GUION.exerciseId)!;
    expect(onExercise[2]).toMatchObject({ answer: correctAnswer(cuentaAtras), passed: true });
    // The ambiguous try is the same as in the hard cases of the evaluation.
    expect(hard.some((a) => a.exerciseId === GUION.exerciseId && a.answer === GUION.answer)).toBe(true);
  });

  it("no cambia los grupos de la demo, porque acaba resolviendo", async () => {
    const plans = planClass(await load(), attempts, { students: 20, speed: 10, seed: 1 });
    const groups = buildClassGroups(simulateDiagnoses(plans, await getMisconceptions()));
    expect(groups.flatMap((g) => g.students.map((s) => s.name))).not.toContain(GUION.name);
  });
});
