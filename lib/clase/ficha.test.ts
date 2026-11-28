import { describe, expect, it } from "vitest";
import type { Misconception } from "@/lib/types";
import {
  FILE_MAX_MESSAGES,
  OTHER_NAME,
  buildStudentFile,
  type FileAttempt,
  type FileDiagnosis,
  type FileMessage,
} from "./ficha";

const now = new Date("2026-11-28T10:00:00Z");
const misconceptions: Misconception[] = [
  { id: "range_includes_end", name: "Cree que range(n) incluye n", description: "d", example: "e" },
  { id: "off_by_one", name: "Se pasa o se queda corto por uno", description: "d", example: "e" },
];
const exercises = [
  { id: "e1", title: "Contar hasta 5" },
  { id: "e2", title: "Cuenta atrás" },
  { id: "e3", title: "Sumar" },
];
const student = { id: "s1", name: "Ana" };

let tick = 1;
const attempt = (exerciseId: string, passed: boolean, answer = `code ${tick}`): FileAttempt => ({
  id: tick++,
  studentId: "s1",
  exerciseId,
  passed,
  answer,
  createdAt: new Date(now.getTime() - 60_000),
});
const diag = (
  exerciseId: string,
  category: FileDiagnosis["category"],
  confidence: number,
  attemptId: number | null,
): FileDiagnosis => ({
  id: tick++,
  exerciseId,
  category,
  confidence,
  evidence: `evidence ${tick}`,
  attemptId,
  createdAt: new Date(now.getTime() - 30_000),
});
const message = (exerciseId: string, role: FileMessage["role"], text: string): FileMessage => ({
  id: tick++,
  exerciseId,
  role,
  text,
});

const build = (overrides: Partial<Parameters<typeof buildStudentFile>[0]> = {}) =>
  buildStudentFile({ student, exercises, attempts: [], diagnoses: [], messages: [], misconceptions, now, ...overrides });

describe("buildStudentFile", () => {
  it("shows the diagnosis evolution in order, with readable names and where it came from", () => {
    const a1 = attempt("e1", false);
    // Inserted out of order on purpose: the id gives the order.
    const second = diag("e1", "range_includes_end", 0.9, null);
    const first = { ...diag("e1", "off_by_one", 0.6, a1.id), id: 0 };
    const file = build({ attempts: [a1], diagnoses: [second, first] });

    expect(file.exercises[0].diagnoses).toEqual([
      expect.objectContaining({ category: "off_by_one", name: "Se pasa o se queda corto por uno", confidence: 0.6, source: "attempt" }),
      expect.objectContaining({ category: "range_includes_end", name: "Cree que range(n) incluye n", confidence: 0.9, source: "tutor" }),
    ]);
    expect(file.exercises[0].diagnoses[0].createdAt).toBe(first.createdAt.toISOString());
  });

  it("gives `other` a readable name too", () => {
    const file = build({ diagnoses: [diag("e1", "other", 0.4, null)] });
    expect(file.exercises[0].diagnoses[0].name).toBe(OTHER_NAME);
  });

  it("each exercise has its state, attempts and the latest answer", () => {
    const file = build({
      attempts: [attempt("e1", false, "for i in range(1, 5):"), attempt("e1", true, "for i in range(1, 6):"), attempt("e2", false, "x")],
    });
    const [e1, e2] = file.exercises;
    expect(e1).toMatchObject({ id: "e1", state: "solved", attempts: 2, lastAnswer: "for i in range(1, 6):" });
    expect(e2).toMatchObject({ id: "e2", state: "in_progress", attempts: 1, lastAnswer: "x" });
  });

  it("exercises without activity go last and are not_started", () => {
    const file = build({ attempts: [attempt("e3", false)] });
    expect(file.exercises.map((e) => e.id)).toEqual(["e3", "e1", "e2"]);
    expect(file.exercises[1]).toMatchObject({ state: "not_started", attempts: 0, lastAnswer: null, diagnoses: [], messages: [] });
  });

  it("a conversation with the Tutor counts as activity and keeps only the latest messages, in order", () => {
    const messages = Array.from({ length: FILE_MAX_MESSAGES + 2 }, (_, i) =>
      message("e2", i % 2 === 0 ? "student" : "tutor", `m${i}`),
    );
    const file = build({ messages: [...messages].reverse() });
    expect(file.exercises[0].id).toBe("e2");
    expect(file.exercises[0].messages.map((m) => m.text)).toEqual(messages.slice(2).map((m) => m.text));
  });

  it("ignores data of exercises that no longer exist", () => {
    const file = build({ attempts: [attempt("old", false)], diagnoses: [diag("old", "off_by_one", 0.9, null)] });
    expect(file.exercises.every((e) => e.attempts === 0 && e.diagnoses.length === 0)).toBe(true);
  });
});

describe("buildStudentFile: after the teacher explained it (#90)", () => {
  const explainedAt = new Date(now.getTime() - 45_000);
  const mark = {
    id: 1,
    category: "range_includes_end" as const,
    members: [{ studentId: "s1", exerciseIds: ["e1"] }],
    createdAt: explainedAt,
  };

  it("says which explanation came before solving, with its readable name and time", () => {
    const solved = { ...attempt("e1", true), createdAt: new Date(now.getTime() - 10_000) };
    const file = build({ attempts: [attempt("e1", false), solved], marks: [mark] });
    expect(file.exercises[0].solvedAfterExplanation).toEqual({
      name: "Cree que range(n) incluye n",
      explainedAt: explainedAt.toISOString(),
    });
  });

  it("is null if they solved it before the explanation or have not solved it", () => {
    const before = { ...attempt("e1", true), createdAt: new Date(now.getTime() - 50_000) };
    expect(build({ attempts: [before], marks: [mark] }).exercises[0].solvedAfterExplanation).toBeNull();
    expect(build({ attempts: [attempt("e1", false)], marks: [mark] }).exercises[0].solvedAfterExplanation).toBeNull();
  });
});
