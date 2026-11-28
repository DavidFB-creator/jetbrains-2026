import { describe, expect, it } from "vitest";
import { misconceptionSchema } from "@/lib/exercises";
import { buildFamilySummary, GENERIC_HOME_TIP, GENERIC_TOPIC } from "./resumen";

const officeHours = { slots: [], openNow: false, nextOpen: null, timeZone: "Europe/Madrid" };
const exercises = [
  { id: "a", title: "Contar hasta 5", targetMisconception: "range_includes_end" as const },
  { id: "b", title: "Cuenta atrás", targetMisconception: "off_by_one" as const },
  { id: "c", title: "Sin tocar", targetMisconception: "off_by_one" as const },
];

describe("resumen de la familia (#198)", () => {
  it("resueltos y en marcha (intentados sin resolver); lo que no ha tocado no sale", () => {
    const summary = buildFamilySummary({
      studentName: "Ana",
      exercises,
      misconceptions: [],
      attempts: [
        { exerciseId: "a", passed: false },
        { exerciseId: "a", passed: true },
        { exerciseId: "b", passed: false },
      ],
      lastActivity: new Date("2026-11-28T10:00:00Z"),
      officeHours,
    });
    expect(summary.solved).toEqual([{ exerciseId: "a", title: "Contar hasta 5", understood: "Contar hasta 5" }]);
    expect(summary.working).toEqual([{ exerciseId: "b", title: "Cuenta atrás", topic: GENERIC_TOPIC, homeTip: GENERIC_HOME_TIP }]);
    expect(summary.lastActivity).toBe("2026-11-28T10:00:00.000Z");
  });

  it("con entendidoFamilia en el ejercicio, «lo que ya ha entendido» es ese texto (#200)", () => {
    const summary = buildFamilySummary({
      studentName: "Ana",
      exercises: [{ ...exercises[0], entendidoFamilia: "Sabe contar hasta donde se le pide." }],
      misconceptions: [],
      attempts: [{ exerciseId: "a", passed: true }],
      lastActivity: null,
      officeHours,
    });
    expect(summary.solved).toEqual([{ exerciseId: "a", title: "Contar hasta 5", understood: "Sabe contar hasta donde se le pide." }]);
  });

  it("con temaFamilia y consejoFamilia en errores.json, usa esos textos (opcionales en el esquema)", () => {
    const entry = { id: "off_by_one" as const, name: "x", description: "x", example: "x", temaFamilia: "Bucles que cuentan", consejoFamilia: "Contad juntos en voz alta." };
    expect(misconceptionSchema.parse(entry)).toMatchObject({ temaFamilia: "Bucles que cuentan", consejoFamilia: "Contad juntos en voz alta." });
    expect(misconceptionSchema.safeParse({ id: "off_by_one", name: "x", description: "x", example: "x" }).success).toBe(true);

    const summary = buildFamilySummary({
      studentName: "Ana",
      exercises,
      misconceptions: [entry],
      attempts: [{ exerciseId: "b", passed: false }],
      lastActivity: null,
      officeHours,
    });
    expect(summary.working[0]).toMatchObject({ topic: "Bucles que cuentan", homeTip: "Contad juntos en voz alta." });
    expect(summary.lastActivity).toBeNull();
  });
});
