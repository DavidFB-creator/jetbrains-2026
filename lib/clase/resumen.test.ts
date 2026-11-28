import { describe, expect, it } from "vitest";
import type { Misconception, MisconceptionId } from "@/lib/types";
import type { GroupDiagnosis, PassedAttempt } from "./grupos";
import { buildClassMap, type MapAttempt } from "./mapa";
import { buildClassSummary } from "./resumen";

const misconceptions: Misconception[] = [
  { id: "range_includes_end", name: "Cree que range(n) incluye n", description: "d", example: "e" },
  { id: "off_by_one", name: "Se pasa o se queda corto por uno", description: "d", example: "e" },
  { id: "range_starts_at_one", name: "Cree que range empieza en 1", description: "d", example: "e" },
];
const students = [
  { id: "ana", name: "Ana" },
  { id: "bea", name: "Bea" },
  { id: "carlos", name: "Carlos" },
];
const exercises = [
  { id: "e1", title: "Contar hasta 5" },
  { id: "e2", title: "Sumar la lista" },
];
const now = new Date(Date.UTC(2026, 10, 28, 12));

let tick = 1;
const at = () => new Date(now.getTime() - 60_000 + tick++ * 10);
const attempt = (studentId: string, exerciseId: string, passed: boolean): MapAttempt => ({
  studentId,
  exerciseId,
  passed,
  createdAt: at(),
});
function diag(studentId: string, exerciseId: string, category: MisconceptionId | "other", confidence = 0.9): GroupDiagnosis {
  const id = tick++;
  return {
    id,
    studentId,
    studentName: studentId,
    exerciseId,
    attemptId: null,
    createdAt: at(),
    category,
    confidence,
    evidence: "…",
    answer: null,
  };
}
const passed = (studentId: string, exerciseId: string): PassedAttempt => ({ id: tick, studentId, exerciseId, createdAt: at() });

function summary(input: { attempts?: MapAttempt[]; diagnoses?: GroupDiagnosis[]; passedAttempts?: PassedAttempt[]; marks?: [] | { category: string; explainedAt: string; total: number; solved: number }[] }) {
  const map = buildClassMap({ students, exercises, attempts: input.attempts ?? [], now });
  return buildClassSummary({
    map,
    diagnoses: input.diagnoses ?? [],
    passedAttempts: input.passedAttempts ?? [],
    misconceptions,
    marks: input.marks ?? [],
  });
}

describe("buildClassSummary", () => {
  it("sin alumnos ni intentos, todo a cero", () => {
    const empty = buildClassSummary({
      map: buildClassMap({ students: [], exercises, attempts: [], now }),
      diagnoses: [],
      passedAttempts: [],
      misconceptions,
      marks: [],
    });
    expect(empty).toEqual({ students: 0, exercises: 2, solved: 0, needsSupport: [], ahead: [], errors: [], perStudent: [] });
  });

  it("las cifras salen del mapa: resueltos, apoyo y van sobrados", () => {
    const s = summary({
      attempts: [
        attempt("ana", "e1", true),
        attempt("ana", "e2", true),
        ...[1, 2, 3].flatMap(() => [attempt("bea", "e1", false), attempt("bea", "e2", false)]),
      ],
    });
    expect(s).toMatchObject({ students: 3, exercises: 2, solved: 2 });
    expect(s.ahead.map((x) => x.id)).toEqual(["ana"]);
    expect(s.needsSupport.map((x) => x.id)).toEqual(["bea"]);
  });

  it("errores del día: cuántos lo tuvieron y cuántos siguen, de más a menos", () => {
    const diagnoses = [
      diag("ana", "e1", "range_includes_end"),
      diag("bea", "e1", "range_includes_end"),
      diag("bea", "e2", "range_includes_end"), // same student twice: counts once
      diag("carlos", "e1", "off_by_one"),
      diag("carlos", "e2", "range_starts_at_one", 0.3), // low confidence: ignored
      diag("ana", "e2", "other"), // never a group
    ];
    const s = summary({ diagnoses, passedAttempts: [passed("ana", "e1")] });
    expect(s.errors).toEqual([
      { category: "range_includes_end", name: "Cree que range(n) incluye n", had: 2, still: 1, mark: null },
      { category: "off_by_one", name: "Se pasa o se queda corto por uno", had: 1, still: 1, mark: null },
    ]);
  });

  it("una marca «Lo he explicado» va con su error", () => {
    const explainedAt = now.toISOString();
    const s = summary({
      diagnoses: [diag("ana", "e1", "range_includes_end")],
      marks: [{ category: "range_includes_end", explainedAt, total: 1, solved: 0 }],
    });
    expect(s.errors[0].mark).toEqual({ explainedAt, total: 1, solved: 0 });
  });

  it("por alumno, en orden alfabético con tildes", () => {
    const map = buildClassMap({
      students: [{ id: "z", name: "Zoe" }, { id: "a", name: "Álvaro" }, { id: "b", name: "Bea" }],
      exercises,
      attempts: [],
      now,
    });
    const s = buildClassSummary({ map, diagnoses: [], passedAttempts: [], misconceptions, marks: [] });
    expect(s.perStudent.map((x) => x.name)).toEqual(["Álvaro", "Bea", "Zoe"]);
  });

  it("por alumno: el ejercicio que más le ha costado (sin resolver primero) y su error más repetido", () => {
    const s = summary({
      attempts: [
        ...[1, 2, 3, 4].map(() => attempt("ana", "e1", false)),
        attempt("ana", "e1", true), // solved after 5 attempts
        attempt("ana", "e2", false), // unsolved: goes first even with fewer attempts
        attempt("bea", "e1", true),
      ],
      diagnoses: [
        diag("ana", "e1", "off_by_one"),
        diag("ana", "e1", "range_includes_end"),
        diag("ana", "e2", "range_includes_end"),
      ],
    });
    expect(s.perStudent).toEqual([
      { id: "ana", name: "Ana", solved: 1, hardest: { title: "Sumar la lista", attempts: 1, solved: false }, error: "Cree que range(n) incluye n" },
      { id: "bea", name: "Bea", solved: 1, hardest: { title: "Contar hasta 5", attempts: 1, solved: true }, error: null },
      { id: "carlos", name: "Carlos", solved: 0, hardest: null, error: null },
    ]);
  });
});
