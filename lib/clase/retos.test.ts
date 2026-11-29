import { beforeAll, describe, expect, it, vi } from "vitest";
import { getClassMap, getStudentFile, loadGroupData } from "@/lib/clase/datos";
import { getStuckWithoutHelp } from "@/lib/clase/atascados-servidor";
import { pushTestSchema } from "@/lib/db/testing";
import { getExercises } from "@/lib/exercises";
import { getBanco } from "@/lib/exercises/banco";
import type { Exercise } from "@/lib/types";
import { elegirParecido, soloDeClase } from "./parecido";
import { buscarEjercicio, getReto, idsDeClase } from "./retos-servidor";

// Outside a request, connection() has nothing to wait for.
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => {},
}));

let clase: Exercise[];
let banco: Exercise[];

beforeAll(async () => {
  [clase, banco] = await Promise.all([getExercises(), getBanco()]);
});

describe("elegirParecido (#262)", () => {
  it("da un reto del banco con el mismo error típico, que no es el que hay en pantalla", () => {
    for (const exercise of clase) {
      const reto = elegirParecido(banco, exercise, new Set());
      expect(reto, exercise.id).not.toBeNull();
      expect(reto!.targetMisconception).toBe(exercise.targetMisconception);
      expect(clase.map((e) => e.id)).not.toContain(reto!.id);
    }
    const reto = banco[0];
    const otro = elegirParecido(banco, reto, new Set());
    expect(otro?.id).not.toBe(reto.id);
    expect(otro?.targetMisconception).toBe(reto.targetMisconception);
  });

  it("no repite: se salta los retos que el alumno ya ha resuelto, y sin ninguno pendiente da null", () => {
    const exercise = clase[0];
    const mismos = banco.filter((r) => r.targetMisconception === exercise.targetMisconception);
    expect(mismos.length).toBeGreaterThanOrEqual(2);

    const resueltos = new Set<string>();
    for (const esperado of mismos) {
      expect(elegirParecido(banco, exercise, resueltos)?.id).toBe(esperado.id);
      resueltos.add(esperado.id);
    }
    expect(elegirParecido(banco, exercise, resueltos)).toBeNull();
  });

  it("desde el último reto pendiente de su error, no se propone a sí mismo", () => {
    const [primero, ...resto] = banco.filter((r) => r.targetMisconception === banco[0].targetMisconception);
    expect(elegirParecido(banco, primero, new Set(resto.map((r) => r.id)))).toBeNull();
  });
});

describe("buscarEjercicio", () => {
  it("encuentra un ejercicio de la clase y un reto del banco; un id inventado, no", async () => {
    expect((await buscarEjercicio(clase[0].id))?.id).toBe(clase[0].id);
    expect((await buscarEjercicio(banco[0].id))?.id).toBe(banco[0].id);
    expect(await buscarEjercicio("no-existe")).toBeUndefined();
    expect(await getReto(clase[0].id)).toBeUndefined();
    expect(await idsDeClase()).toEqual(new Set(clase.map((e) => e.id)));
  });

  it("soloDeClase deja fuera las filas de los retos", () => {
    const ids = new Set(clase.map((e) => e.id));
    expect(soloDeClase([{ exerciseId: clase[0].id }, { exerciseId: banco[0].id }], ids)).toEqual([{ exerciseId: clase[0].id }]);
  });
});

describe("el profesor no ve los retos del banco como trabajo de clase", () => {
  const ANA = "0b0e7c1e-6a3f-4c55-9d2e-5f1a2b3c4d62";

  it("mapa, grupos, atascados y ficha: solo los ejercicios de la clase", async () => {
    const { db, schema } = await pushTestSchema();
    const reto = banco[0];
    await db.insert(schema.students).values({ id: ANA, name: "Ana" });
    // Three failed attempts on a reto, with a diagnosis and a message to the Tutor; then solved.
    const rows = await db
      .insert(schema.attempts)
      .values([1, 2, 3].map(() => ({ studentId: ANA, exerciseId: reto.id, answer: "x", output: "", passed: false, timedOut: false })))
      .returning({ id: schema.attempts.id });
    await db.insert(schema.diagnoses).values({
      studentId: ANA,
      exerciseId: reto.id,
      attemptId: rows[2].id,
      category: reto.targetMisconception,
      confidence: 0.9,
      evidence: "…",
    });
    await db.insert(schema.tutorMessages).values({ studentId: ANA, exerciseId: reto.id, role: "student", text: "no sé" });

    const map = await getClassMap();
    expect(map.exercises.map((e) => e.id)).toEqual(clase.map((e) => e.id));
    expect(map.cells.filter((c) => c.studentId === ANA).every((c) => c.state === "not_started")).toBe(true);

    const { diagnoses } = await loadGroupData();
    expect(diagnoses).toEqual([]);
    expect(await getStuckWithoutHelp()).toEqual([]);

    const file = await getStudentFile(ANA);
    expect(file?.exercises.map((e) => e.id).sort()).toEqual(clase.map((e) => e.id).sort());
    expect(file?.exercises.every((e) => e.attempts === 0 && e.diagnoses.length === 0)).toBe(true);

    await db
      .insert(schema.attempts)
      .values({ studentId: ANA, exerciseId: reto.id, answer: "x", output: "", passed: true, timedOut: false });
    expect((await loadGroupData()).passedAttempts).toEqual([]);
  });
});
