import { describe, expect, it } from "vitest";
import { buildClassMap, type MapAttempt } from "@/lib/clase/mapa";
import { parseMapView, rowStats, rowsThatWouldMove, sortStudents, stableRows, withStuck } from "./orden-mapa";

const now = new Date(Date.UTC(2026, 10, 28, 12));
const students = [
  { id: "ana", name: "Ana" },
  { id: "bea", name: "Bea" },
  { id: "carlos", name: "Carlos" },
  { id: "dani", name: "Dani" },
];
const exercises = [
  { id: "e1", title: "E1" },
  { id: "e2", title: "E2" },
];
let t = 0;
const a = (studentId: string, exerciseId: string, passed: boolean): MapAttempt => ({
  studentId,
  exerciseId,
  passed,
  createdAt: new Date(now.getTime() - 60_000 + t++),
});
const fails = (s: string, e: string, n: number) => Array.from({ length: n }, () => a(s, e, false));

// Ana: everything solved. Bea: stuck in 2 (3 + 4 failures). Carlos: stuck in 1 (3 failures).
// Dani: stuck in 1 (5 failures), nothing solved.
const map = buildClassMap({
  students,
  exercises,
  now,
  attempts: [
    a("ana", "e1", true),
    a("ana", "e2", true),
    ...fails("bea", "e1", 3),
    ...fails("bea", "e2", 4),
    ...fails("carlos", "e1", 3),
    a("carlos", "e2", false),
    a("carlos", "e2", true),
    ...fails("dani", "e1", 5),
  ],
});
const stats = rowStats(map);
const plain = (s: { name: string }) => s.name;

describe("rowStats", () => {
  it("atascados, intentos fallidos y resueltos de cada alumno", () => {
    expect(stats.get("bea")).toEqual({ stuck: 2, failed: 7, solved: 0 });
    expect(stats.get("carlos")).toEqual({ stuck: 1, failed: 4, solved: 1 });
    expect(stats.get("ana")).toEqual({ stuck: 0, failed: 0, solved: 2 });
  });
});

describe("sortStudents", () => {
  it("por nombre (por defecto)", () => {
    expect(sortStudents([...students].reverse(), stats, "nombre", plain)).toEqual(["ana", "bea", "carlos", "dani"]);
  });

  it("más atascados primero; si empatan, más intentos fallidos", () => {
    expect(sortStudents(students, stats, "atascados", plain)).toEqual(["bea", "dani", "carlos", "ana"]);
  });

  it("menos avance primero; si empatan, por nombre", () => {
    expect(sortStudents(students, stats, "avance", plain)).toEqual(["bea", "dani", "carlos", "ana"]);
  });

  it("modo proyector: «Nombre» ordena por alias y con los números en orden", () => {
    const alias: Record<string, string> = { ana: "Alumno 10", bea: "Alumno 2", carlos: "Alumno 1", dani: "Alumno 3" };
    expect(sortStudents(students, stats, "nombre", (s) => alias[s.id])).toEqual(["carlos", "bea", "dani", "ana"]);
  });
});

describe("filtro y Reordenar", () => {
  it("«Solo con algún atascado» quita a quien no tiene ninguno, sin cambiar el orden", () => {
    expect(withStuck(["ana", "dani", "bea", "carlos"], stats)).toEqual(["dani", "bea", "carlos"]);
  });

  it("con el refresco, ninguna fila salta: las que estaban se quedan, las nuevas al final", () => {
    const existing = new Set(["a", "b", "c", "d", "e"]);
    expect(stableRows(null, ["c", "a"], existing)).toEqual(["c", "a"]);
    // «b» is now first in the fresh order and «a» is no longer stuck: nothing moves until «Reordenar».
    expect(stableRows(["c", "a"], ["b", "c"], existing)).toEqual(["c", "a", "b"]);
    // A student who is gone (not in the class any more) does leave.
    expect(stableRows(["c", "a", "x"], ["c"], existing)).toEqual(["c", "a"]);
  });

  it("cuenta las filas que cambiarían de sitio", () => {
    expect(rowsThatWouldMove(["a", "b", "c", "d"], ["a", "b", "c", "d"])).toBe(0);
    expect(rowsThatWouldMove(["a", "b", "c", "d"], ["b", "a", "c", "d"])).toBe(2);
  });
});

describe("parseMapView", () => {
  it("lee lo recordado y vuelve al defecto si no sirve", () => {
    expect(parseMapView('{"sort":"atascados","onlyStuck":true}')).toEqual({ sort: "atascados", onlyStuck: true });
    expect(parseMapView('{"sort":"inventado"}')).toEqual({ sort: "nombre", onlyStuck: false });
    expect(parseMapView("{no-json")).toEqual({ sort: "nombre", onlyStuck: false });
    expect(parseMapView(null)).toEqual({ sort: "nombre", onlyStuck: false });
  });
});
