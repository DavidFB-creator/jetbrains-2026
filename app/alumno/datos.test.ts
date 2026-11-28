import { beforeAll, describe, expect, it } from "vitest";
import { pushTestSchema } from "@/lib/db/testing";
import { pendingExplanation } from "./datos";

const STUDENT = "0b6a1f7e-2c3d-4e5f-8a9b-1c2d3e4f5a6b";
const EXERCISE = "predecir-range-3";
let db: Awaited<ReturnType<typeof pushTestSchema>>["db"];
let schema: Awaited<ReturnType<typeof pushTestSchema>>["schema"];

// Each row strictly later than the previous one, as in real use.
const later = () => new Promise((resolve) => setTimeout(resolve, 5));

async function attempt(answer: string, passed: boolean) {
  await later();
  await db
    .insert(schema.attempts)
    .values({ studentId: STUDENT, exerciseId: EXERCISE, answer, output: "", passed, timedOut: false });
}

async function message(role: "student" | "tutor", text: string) {
  await later();
  await db.insert(schema.tutorMessages).values({ studentId: STUDENT, exerciseId: EXERCISE, role, text });
}

beforeAll(async () => {
  ({ db, schema } = await pushTestSchema());
  await db.insert(schema.students).values({ id: STUDENT, name: "Ana" });
});

describe("pendingExplanation", () => {
  it("is null before any attempt", async () => {
    await expect(pendingExplanation(STUDENT, EXERCISE)).resolves.toBeNull();
  });

  it("returns the failed prediction until the student writes to the Tutor", async () => {
    await attempt("1\n2\n3", false);
    await expect(pendingExplanation(STUDENT, EXERCISE)).resolves.toBe("1\n2\n3");

    await message("tutor", "Parece que todavía no sale. ¿Qué crees que está pasando?");
    await expect(pendingExplanation(STUDENT, EXERCISE)).resolves.toBe("1\n2\n3"); // the Tutor writing does not count

    await message("student", "Yo esperaba «1, 2, 3» y sale «0, 1, 2», ¿por qué?");
    await expect(pendingExplanation(STUDENT, EXERCISE)).resolves.toBeNull();
  });

  it("is pending again after another failed prediction, and never once it is right", async () => {
    await attempt("0\n1\n2\n3", false);
    await expect(pendingExplanation(STUDENT, EXERCISE)).resolves.toBe("0\n1\n2\n3");

    await message("student", "¿range(3) no llega al 3?");
    await attempt("0\n1\n2", true);
    await expect(pendingExplanation(STUDENT, EXERCISE)).resolves.toBeNull();
  });
});
