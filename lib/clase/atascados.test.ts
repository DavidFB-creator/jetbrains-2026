import { describe, expect, it } from "vitest";
import type { Misconception } from "@/lib/types";
import { buildStuckWithoutHelp, stuckSince, type HelpMessage, type LatestDiagnosis } from "./atascados";
import type { MapAttempt } from "./mapa";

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
  return buildStuckWithoutHelp({ students, exercises, attempts, messages, diagnoses, misconceptions, now });
}

describe("stuckSince", () => {
  it("es el 3.er fallo si llega antes que los 5 minutos", () => {
    expect(stuckSince([fail("a", "e", 4), fail("a", "e", 3), fail("a", "e", 2)])).toEqual(minAgo(2));
  });
  it("son los 5 minutos desde el primer intento si llegan antes", () => {
    expect(stuckSince([fail("a", "e", 12)])).toEqual(minAgo(7));
  });
});

describe("buildStuckWithoutHelp", () => {
  it("solo los atascados (mismo criterio que el mapa) que no han escrito al Tutor en ese ejercicio", () => {
    const attempts = [
      ...[3, 2, 1].map((m) => fail("ana", "e1", m)), // stuck by attempts, has not asked
      ...[3, 2, 1].map((m) => fail("bea", "e1", m)), // stuck, but asked the Tutor in e1
      fail("carlos", "e1", 1), // still working: not stuck
    ];
    const messages: HelpMessage[] = [
      { studentId: "bea", exerciseId: "e1", role: "student" },
      { studentId: "ana", exerciseId: "e2", role: "student" }, // another exercise: does not count
    ];
    expect(build(attempts, messages).map((s) => s.student.id)).toEqual(["ana"]);
  });

  it("los mensajes del Tutor no cuentan como pedir ayuda", () => {
    const attempts = [fail("ana", "e1", 10)];
    expect(build(attempts, [{ studentId: "ana", exerciseId: "e1", role: "tutor" }])).toHaveLength(1);
  });

  it("resolverlo lo saca de la lista", () => {
    const attempts = [fail("ana", "e1", 10), { ...fail("ana", "e1", 1), passed: true }];
    expect(build(attempts)).toEqual([]);
  });

  it("ordena por tiempo atascado, de más a menos, con el último diagnóstico", () => {
    const attempts = [
      fail("ana", "e1", 8), // stuck since 3 min ago
      fail("bea", "e1", 20), // stuck since 15 min ago
      fail("bea", "e2", 6), // stuck since 1 min ago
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
