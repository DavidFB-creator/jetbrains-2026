import { describe, expect, it } from "vitest";
import type { Misconception } from "@/lib/types";
import { buildStuckWithoutHelp, stuckSince, type HelpMessage, type LatestDiagnosis } from "./atascados";
import { buildClassMap, type MapAttempt } from "./mapa";

const misconceptions: Misconception[] = [
  { id: "range_includes_end", name: "Cree que range(n) incluye n", description: "d", example: "e" },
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
const minAgo = (m: number) => new Date(now.getTime() - m * 60_000);
const fail = (studentId: string, exerciseId: string, minutesAgo: number): MapAttempt => ({
  studentId,
  exerciseId,
  passed: false,
  createdAt: minAgo(minutesAgo),
});

function build(attempts: MapAttempt[], messages: HelpMessage[] = [], diagnoses: LatestDiagnosis[] = []) {
  return buildStuckWithoutHelp({ students, exercises, attempts, messages, diagnoses, misconceptions });
}

describe("stuckSince", () => {
  it("es el momento del 3.er fallo", () => {
    expect(stuckSince([fail("a", "e", 4), fail("a", "e", 2), fail("a", "e", 3), fail("a", "e", 1)])).toEqual(minAgo(2));
  });
  it("con menos de 3 fallos no cuenta, aunque haga mucho del primero", () => {
    expect(stuckSince([fail("a", "e", 60), fail("a", "e", 59)])).toBeNull();
  });
  it("resuelto no cuenta", () => {
    expect(
      stuckSince([fail("a", "e", 4), fail("a", "e", 3), fail("a", "e", 2), { ...fail("a", "e", 1), passed: true }]),
    ).toBeNull();
  });
});

describe("buildStuckWithoutHelp", () => {
  it("3 fallos en el mismo ejercicio y sin escribir al Tutor en él", () => {
    const attempts = [
      ...[3, 2, 1].map((m) => fail("ana", "e1", m)), // 3 failures, has not asked
      ...[3, 2, 1].map((m) => fail("bea", "e1", m)), // 3 failures, but asked the Tutor in e1
      fail("carlos", "e1", 2), // 1 + 1 failures in two exercises: not 3 in the same one
      fail("carlos", "e2", 1),
    ];
    const messages: HelpMessage[] = [
      { studentId: "bea", exerciseId: "e1", role: "student" },
      { studentId: "ana", exerciseId: "e2", role: "student" }, // another exercise: does not count
    ];
    expect(build(attempts, messages).map((s) => s.student.id)).toEqual(["ana"]);
  });

  it("reloj: a los 15 minutos el mapa ve atascados a los que dejaron un ejercicio a medias; el aviso no cambia", () => {
    const attempts = [
      ...[3, 2, 1].map((m) => fail("ana", "e1", m)), // keeps trying and failing
      fail("bea", "e1", 2), // left it half done
      fail("carlos", "e2", 1), // left it half done
    ];
    const stuckInMap = (at: Date) =>
      buildClassMap({ students, exercises, attempts, now: at })
        .cells.filter((c) => c.state === "stuck")
        .map((c) => c.studentId);
    const later = new Date(now.getTime() + 15 * 60_000);

    expect(stuckInMap(now)).toEqual(["ana"]);
    expect(stuckInMap(later)).toEqual(["ana", "bea", "carlos"]); // the map's 5-minute rule
    // The notice does not depend on the clock: the same list at minute 0 and at minute 15.
    expect(build(attempts).map((s) => s.student.id)).toEqual(["ana"]);
  });

  it("los mensajes del Tutor no cuentan como pedir ayuda", () => {
    const attempts = [3, 2, 1].map((m) => fail("ana", "e1", m));
    expect(build(attempts, [{ studentId: "ana", exerciseId: "e1", role: "tutor" }])).toHaveLength(1);
  });

  it("resolverlo lo saca de la lista", () => {
    const attempts = [...[4, 3, 2].map((m) => fail("ana", "e1", m)), { ...fail("ana", "e1", 1), passed: true }];
    expect(build(attempts)).toEqual([]);
  });

  it("ordena por el 3.er fallo, el más antiguo primero, con el último diagnóstico", () => {
    const attempts = [
      ...[5, 4, 3].map((m) => fail("ana", "e1", m)), // 3rd failure 3 min ago
      ...[17, 16, 15].map((m) => fail("bea", "e1", m)), // 15 min ago
      ...[3, 2, 1].map((m) => fail("bea", "e2", m)), // 1 min ago
    ];
    const diagnoses: LatestDiagnosis[] = [
      { id: 1, studentId: "bea", exerciseId: "e1", category: "other" },
      { id: 2, studentId: "bea", exerciseId: "e1", category: "range_includes_end" },
    ];
    expect(build(attempts, [], diagnoses)).toEqual([
      {
        student: { id: "bea", name: "Bea" },
        exercises: [
          {
            exerciseId: "e1",
            title: "Contar hasta 5",
            stuckSince: minAgo(15).toISOString(),
            diagnosis: "Cree que range(n) incluye n",
          },
          { exerciseId: "e2", title: "Sumar la lista", stuckSince: minAgo(1).toISOString(), diagnosis: null },
        ],
      },
      {
        student: { id: "ana", name: "Ana" },
        exercises: [
          { exerciseId: "e1", title: "Contar hasta 5", stuckSince: minAgo(3).toISOString(), diagnosis: null },
        ],
      },
    ]);
  });
});
