import { describe, expect, it } from "vitest";
import type { Misconception, MisconceptionId } from "@/lib/types";
import {
  GROUP_MAX_EXAMPLES,
  GROUP_MIN_CONFIDENCE,
  buildClassGroups,
  type GroupDiagnosis,
  type PassedAttempt,
} from "./grupos";

const misconceptions: Misconception[] = [
  { id: "range_includes_end", name: "Cree que range(n) incluye n", description: "d", example: "e" },
  { id: "range_starts_at_one", name: "Cree que range empieza en 1", description: "d", example: "e" },
  { id: "off_by_one", name: "Se pasa o se queda corto por uno", description: "d", example: "e" },
];

// One shared clock: every diagnosis and attempt gets a later id and time than the previous one.
let tick = 1;
const T0 = Date.UTC(2026, 10, 28, 10);

function diag(
  studentId: string,
  exerciseId: string,
  category: MisconceptionId | "other",
  confidence = 0.9,
  answer: string | null = `answer of ${studentId}`,
): GroupDiagnosis {
  const attemptId = tick++; // the failed attempt it diagnoses
  const id = tick++;
  return {
    id,
    studentId,
    studentName: studentId.toUpperCase(),
    exerciseId,
    attemptId,
    createdAt: new Date(T0 + id * 1000),
    category,
    confidence,
    evidence: `evidence ${studentId} ${exerciseId}`,
    answer,
  };
}

function passed(studentId: string, exerciseId: string): PassedAttempt {
  const id = tick++;
  return { id, studentId, exerciseId, createdAt: new Date(T0 + id * 1000) };
}

describe("buildClassGroups", () => {
  it("is empty without diagnoses", () => {
    expect(buildClassGroups({ diagnoses: [], misconceptions })).toEqual([]);
  });

  it("groups students by category with the readable name", () => {
    const groups = buildClassGroups({
      diagnoses: [diag("ana", "e1", "range_includes_end"), diag("bea", "e1", "range_includes_end")],
      misconceptions,
    });
    expect(groups).toHaveLength(1);
    expect(groups[0].category).toBe("range_includes_end");
    expect(groups[0].name).toBe("Cree que range(n) incluye n");
    expect(groups[0].students).toEqual([
      { id: "ana", name: "ANA" },
      { id: "bea", name: "BEA" },
    ]);
  });

  it("uses only the latest diagnosis of each student and exercise", () => {
    const groups = buildClassGroups({
      diagnoses: [diag("ana", "e1", "range_includes_end"), diag("ana", "e1", "off_by_one")],
      misconceptions,
    });
    expect(groups.map((g) => g.category)).toEqual(["off_by_one"]);
  });

  it("keeps the current diagnoses of different exercises", () => {
    const groups = buildClassGroups({
      diagnoses: [diag("ana", "e1", "range_includes_end"), diag("ana", "e2", "off_by_one")],
      misconceptions,
    });
    expect(groups.map((g) => g.category).sort()).toEqual(["off_by_one", "range_includes_end"]);
  });

  it("ignores low confidence and `other`", () => {
    const groups = buildClassGroups({
      diagnoses: [
        diag("ana", "e1", "range_includes_end", GROUP_MIN_CONFIDENCE - 0.01),
        diag("bea", "e1", "other", 1),
        diag("carlos", "e1", "off_by_one", GROUP_MIN_CONFIDENCE),
      ],
      misconceptions,
    });
    expect(groups.map((g) => g.category)).toEqual(["off_by_one"]);
  });

  it("a low-confidence latest diagnosis hides an older confident one", () => {
    const groups = buildClassGroups({
      diagnoses: [diag("ana", "e1", "range_includes_end", 0.9), diag("ana", "e1", "range_includes_end", 0.3)],
      misconceptions,
    });
    expect(groups).toEqual([]);
  });

  it("counts a student once even with the same error in several exercises", () => {
    const groups = buildClassGroups({
      diagnoses: [diag("ana", "e1", "off_by_one"), diag("ana", "e2", "off_by_one")],
      misconceptions,
    });
    expect(groups[0].students).toHaveLength(1);
    expect(groups[0].examples).toHaveLength(1);
  });

  it("sorts groups by size, then by the closed-list order", () => {
    const groups = buildClassGroups({
      diagnoses: [
        diag("ana", "e1", "range_starts_at_one"),
        diag("bea", "e1", "off_by_one"),
        diag("carlos", "e1", "off_by_one"),
        diag("dani", "e1", "range_includes_end"),
      ],
      misconceptions,
    });
    expect(groups.map((g) => [g.category, g.students.length])).toEqual([
      ["off_by_one", 2],
      ["range_includes_end", 1],
      ["range_starts_at_one", 1],
    ]);
  });

  it("gives up to the most recent examples, one per student, with answer and evidence", () => {
    const students = ["ana", "bea", "carlos", "dani", "eva"];
    const diagnoses = students.map((s) => diag(s, "e1", "range_includes_end"));
    diagnoses.push(diag("fran", "e1", "range_includes_end", 0.9, null));
    const [group] = buildClassGroups({ diagnoses, misconceptions });
    expect(group.students).toHaveLength(6);
    expect(group.examples).toHaveLength(GROUP_MAX_EXAMPLES);
    expect(group.examples[0]).toEqual({ studentName: "FRAN", answer: "", evidence: "evidence fran e1" });
    expect(group.examples.map((e) => e.studentName)).toEqual(["FRAN", "EVA", "DANI"]);
  });
});

describe("buildClassGroups: who already solved it", () => {
  it("a student who solves the exercise after the diagnosis no longer counts", () => {
    const diagnoses = [diag("ana", "e1", "range_includes_end"), diag("bea", "e1", "range_includes_end")];
    const groups = buildClassGroups({ diagnoses, misconceptions, passedAttempts: [passed("ana", "e1")] });
    expect(groups[0].students.map((s) => s.id)).toEqual(["bea"]);
    expect(groups[0].examples.map((e) => e.studentName)).toEqual(["BEA"]);
  });

  it("the group disappears when everybody in it has solved it", () => {
    const groups = buildClassGroups({
      diagnoses: [diag("ana", "e1", "range_includes_end")],
      misconceptions,
      passedAttempts: [passed("ana", "e1")],
    });
    expect(groups).toEqual([]);
  });

  it("stays in the group while still failing another exercise with the same error", () => {
    const diagnoses = [diag("ana", "e1", "off_by_one"), diag("ana", "e2", "off_by_one")];
    const groups = buildClassGroups({ diagnoses, misconceptions, passedAttempts: [passed("ana", "e1")] });
    expect(groups[0].students.map((s) => s.id)).toEqual(["ana"]);
    expect(groups[0].examples).toEqual([{ studentName: "ANA", answer: "answer of ana", evidence: "evidence ana e2" }]);
  });

  it("only a pass AFTER the diagnosis counts, and only in the same exercise", () => {
    const earlier = passed("ana", "e1"); // solved, then failed again and got diagnosed
    const diagnoses = [diag("ana", "e1", "off_by_one")];
    const otherExercise = passed("ana", "e2");
    const groups = buildClassGroups({ diagnoses, misconceptions, passedAttempts: [earlier, otherExercise] });
    expect(groups[0].students.map((s) => s.id)).toEqual(["ana"]);
  });

  it("without a known attempt, compares times", () => {
    const d = { ...diag("ana", "e1", "off_by_one"), attemptId: null };
    const before = { ...passed("ana", "e1"), createdAt: new Date(d.createdAt.getTime() - 1) };
    const after = { ...passed("ana", "e1"), createdAt: new Date(d.createdAt.getTime() + 1) };
    expect(buildClassGroups({ diagnoses: [d], misconceptions, passedAttempts: [before] })).toHaveLength(1);
    expect(buildClassGroups({ diagnoses: [d], misconceptions, passedAttempts: [after] })).toEqual([]);
  });
});
