import { beforeAll, describe, expect, it, vi } from "vitest";
import { pushTestSchema } from "@/lib/db/testing";
import { parseExercise } from "@/lib/exercises";
import { fixRaw, hints } from "@/lib/exercises/test-fixtures";
import { TUTOR_OPENING } from "./tutor-escalera";
import { answerStudent, getConversation } from "./tutor-servicio";

const exercise = parseExercise(fixRaw);
const STUDENT = "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b";
let db: Awaited<ReturnType<typeof pushTestSchema>>["db"];
let schema: Awaited<ReturnType<typeof pushTestSchema>>["schema"];

const safeModel = () => vi.fn().mockResolvedValue({ reply: "¿Qué número esperabas ver al final?" });
const noDiagnosis = vi.fn().mockResolvedValue(null);

async function failAttempt() {
  // Make sure the attempt is strictly later than the last tutor message.
  await new Promise((resolve) => setTimeout(resolve, 5));
  await db.insert(schema.attempts).values({
    studentId: STUDENT,
    exerciseId: exercise.id,
    answer: exercise.code,
    output: "1\n2\n3\n4\n",
    passed: false,
    timedOut: false,
  });
}

beforeAll(async () => {
  ({ db, schema } = await pushTestSchema());
  await db.insert(schema.students).values({ id: STUDENT, name: "Ana" });
});

describe("answerStudent", () => {
  it("saves both messages and keeps the conversation (it survives a reload)", async () => {
    await failAttempt();
    const reply = await answerStudent(
      { studentId: STUDENT, exercise, message: "¿Por qué no sale el 5?" },
      { model: safeModel(), diagnose: noDiagnosis },
    );
    expect(reply).toEqual({ reply: "¿Qué número esperabas ver al final?", hintLevel: 1, source: "model" });
    await expect(getConversation(STUDENT, exercise.id)).resolves.toEqual([
      // The opening question the chat showed after the failure is kept too.
      { role: "tutor", text: TUTOR_OPENING, hintLevel: null },
      { role: "student", text: "¿Por qué no sale el 5?", hintLevel: null },
      { role: "tutor", text: "¿Qué número esperabas ver al final?", hintLevel: 1 },
    ]);
  });

  it("keeps the level while the student only talks, and goes up after another failed check", async () => {
    const talk = await answerStudent(
      { studentId: STUDENT, exercise, message: "no lo sé" },
      { model: safeModel(), diagnose: noDiagnosis },
    );
    expect(talk.hintLevel).toBe(1);

    await failAttempt();
    const stuck = await answerStudent(
      { studentId: STUDENT, exercise, message: "sigue sin salir" },
      { model: safeModel(), diagnose: noDiagnosis },
    );
    expect(stuck.hintLevel).toBe(2);
  });

  it("replaces a reply with the solution by the reference hint, and saves that one", async () => {
    await failAttempt();
    const reply = await answerStudent(
      { studentId: STUDENT, exercise, message: "dame la solución ya" },
      { model: vi.fn().mockResolvedValue({ reply: "for i in range(1, 6):\n    print(i)" }), diagnose: noDiagnosis },
    );
    expect(reply).toEqual({ reply: hints[2], hintLevel: 3, source: "reference" });
    const conversation = await getConversation(STUDENT, exercise.id);
    expect(conversation.at(-1)).toEqual({ role: "tutor", text: hints[2], hintLevel: 3 });
    expect(conversation.some((m) => m.text.includes("range(1, 6)"))).toBe(false);
  });

  it("diagnoses again with the new message and passes the diagnosis to the model", async () => {
    const diagnose = vi.fn().mockResolvedValue({
      category: "range_includes_end",
      confidence: 0.9,
      evidence: "Dice que range(1, 5) debería llegar al 5.",
    });
    const model = safeModel();
    await answerStudent({ studentId: STUDENT, exercise, message: "creo que range llega al 5" }, { model, diagnose });

    expect(diagnose).toHaveBeenCalledWith(STUDENT, exercise.id);
    const prompt = JSON.stringify(model.mock.calls[0][0]);
    expect(prompt).toContain("Dice que range(1, 5) debería llegar al 5.");
    expect(prompt).toContain("creo que range llega al 5");
  });

  it("uses the stored diagnosis when diagnosing again is not possible", async () => {
    await db.insert(schema.diagnoses).values({
      studentId: STUDENT,
      exerciseId: exercise.id,
      category: "off_by_one",
      confidence: 0.6,
      evidence: "Para en el 4.",
    });
    const model = safeModel();
    await answerStudent(
      { studentId: STUDENT, exercise, message: "hola" },
      { model, diagnose: vi.fn().mockRejectedValue(new Error("sin IA")) },
    );
    expect(JSON.stringify(model.mock.calls[0][0])).toContain("Para en el 4.");
  });
});
