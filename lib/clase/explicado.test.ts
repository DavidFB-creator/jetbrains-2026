import { describe, expect, it } from "vitest";
import { explainedBeforeSolving, teachingProgress, type TeachingMark } from "./explicado";
import type { PassedAttempt } from "./grupos";

const T = Date.UTC(2026, 10, 28, 10, 42);
const at = (offsetMs: number) => new Date(T + offsetMs);

const mark: TeachingMark = {
  id: 1,
  category: "range_includes_end",
  createdAt: at(0),
  members: [
    { studentId: "ana", exerciseIds: ["e1"] },
    { studentId: "bea", exerciseIds: ["e1", "e2"] },
    { studentId: "carlos", exerciseIds: ["e2"] },
  ],
};

let id = 1;
const pass = (studentId: string, exerciseId: string, offsetMs: number): PassedAttempt => ({
  id: id++,
  studentId,
  exerciseId,
  createdAt: at(offsetMs),
});

describe("teachingProgress", () => {
  it("nobody has solved it yet right after explaining", () => {
    expect(teachingProgress(mark, [])).toEqual({ total: 3, solved: 0 });
  });

  it("counts members who pass one of their exercises after the explanation", () => {
    const passed = [pass("ana", "e1", 60_000), pass("bea", "e2", 120_000)];
    expect(teachingProgress(mark, passed)).toEqual({ total: 3, solved: 2 });
  });

  it("passes before the explanation do not count", () => {
    expect(teachingProgress(mark, [pass("ana", "e1", -1), pass("carlos", "e2", 0)])).toEqual({ total: 3, solved: 0 });
  });

  it("only students who were in the group count, and only in their exercises", () => {
    const passed = [
      pass("dani", "e1", 60_000), // joined the group later or was never in it
      pass("ana", "e2", 60_000), // Ana had this error in e1, not e2
    ];
    expect(teachingProgress(mark, passed)).toEqual({ total: 3, solved: 0 });
  });

  it("a student counts once even if they solve several exercises", () => {
    expect(teachingProgress(mark, [pass("bea", "e1", 1000), pass("bea", "e2", 2000)])).toEqual({ total: 3, solved: 1 });
  });
});

describe("explainedBeforeSolving", () => {
  it("finds the mark after which the student solved that exercise", () => {
    expect(explainedBeforeSolving([mark], "bea", "e2", [pass("bea", "e2", 5000)])).toBe(mark);
  });

  it("is null if they solved it before, in another exercise, or were not in the group", () => {
    expect(explainedBeforeSolving([mark], "bea", "e2", [pass("bea", "e2", -5000)])).toBeNull();
    expect(explainedBeforeSolving([mark], "ana", "e2", [pass("ana", "e2", 5000)])).toBeNull();
    expect(explainedBeforeSolving([mark], "dani", "e1", [pass("dani", "e1", 5000)])).toBeNull();
    expect(explainedBeforeSolving([], "ana", "e1", [pass("ana", "e1", 5000)])).toBeNull();
  });
});
