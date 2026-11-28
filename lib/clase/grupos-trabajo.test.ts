import { describe, expect, it } from "vitest";
import type { Misconception } from "@/lib/types";
import type { GroupDiagnosis } from "./grupos";
import {
  buildWorkGroups,
  groupSizes,
  projectableGroups,
  WORK_GROUP_MAX,
  WORK_GROUP_MIN,
  workGroupsText,
  type WorkGroup,
} from "./grupos-trabajo";

const misconceptions = [
  { id: "range_includes_end", name: "Cree que range(n) incluye n" },
  { id: "accumulator_reset", name: "Reinicia el acumulador dentro del bucle" },
] as Misconception[];
const exercises = [
  { id: "contar", title: "Contar hasta 5" },
  { id: "sumar", title: "Sumar del 1 al 10" },
];
const student = (name: string) => ({ id: name.toLowerCase(), name });

let nextId = 1;
function diag(name: string, exerciseId: string, category: GroupDiagnosis["category"], confidence = 0.9): GroupDiagnosis {
  return {
    id: nextId++,
    studentId: name.toLowerCase(),
    studentName: name,
    exerciseId,
    attemptId: null,
    createdAt: new Date(0),
    answer: null,
    category,
    confidence,
    evidence: "…",
  } as GroupDiagnosis;
}

const everyId = (groups: WorkGroup[]) => groups.flatMap((g) => g.members.map((m) => m.id));

function checkShape(groups: WorkGroup[], studentCount: number) {
  const ids = everyId(groups);
  expect(new Set(ids).size).toBe(ids.length); // nobody twice
  expect(ids).toHaveLength(studentCount); // nobody left out
  for (const g of groups) {
    expect(g.members.length).toBeGreaterThanOrEqual(WORK_GROUP_MIN);
    expect(g.members.length).toBeLessThanOrEqual(WORK_GROUP_MAX);
  }
}

describe("groupSizes", () => {
  it("reparte en grupos de 2 a 4, lo más iguales posible, y nunca de 1", () => {
    expect(groupSizes(0)).toEqual([]);
    expect(groupSizes(1)).toEqual([]);
    expect(groupSizes(2)).toEqual([2]);
    expect(groupSizes(3)).toEqual([3]);
    expect(groupSizes(4)).toEqual([2, 2]);
    expect(groupSizes(5)).toEqual([3, 2]);
    expect(groupSizes(7)).toEqual([3, 2, 2]);
    for (let n = 2; n <= 40; n++) {
      const sizes = groupSizes(n);
      expect(sizes.reduce((a, b) => a + b, 0)).toBe(n);
      expect(Math.min(...sizes)).toBeGreaterThanOrEqual(2);
      expect(Math.max(...sizes)).toBeLessThanOrEqual(4);
    }
  });
});

describe("buildWorkGroups", () => {
  const students = ["Ana", "Bea", "Carlos", "Dani", "Elena", "Hugo", "Marta", "Óscar"].map(student);

  it("mezcla a quien lo ha resuelto con quien tiene ese error en ese ejercicio", () => {
    const groups = buildWorkGroups({
      students,
      exercises,
      active: [diag("Hugo", "contar", "range_includes_end"), diag("Elena", "contar", "range_includes_end")],
      solved: new Set(["marta contar"]),
      misconceptions,
      seed: 1,
    });
    checkShape(groups, students.length);
    const mixed = groups.filter((g) => g.exercise);
    expect(mixed).toHaveLength(1);
    expect(mixed[0].members.map((m) => m.name)).toEqual(["Elena", "Hugo", "Marta"]);
    expect(mixed[0].exercise).toEqual({ id: "contar", title: "Contar hasta 5" });
    expect(mixed[0].note).toBe("Marta ya lo ha resuelto. Elena y Hugo tienen este error: «Cree que range(n) incluye n».");
    // The others, at random and without saying why.
    for (const g of groups.filter((g) => !g.exercise)) expect(g.note).toBeNull();
  });

  it("varios grupos si hay varios que lo han resuelto, y nunca más de 3 con el error por grupo", () => {
    const stuck = ["Ana", "Bea", "Carlos", "Dani", "Elena", "Hugo", "Iker"];
    const all = [...stuck, "Marta", "Óscar", "Pablo"].map(student);
    const groups = buildWorkGroups({
      students: all,
      exercises,
      active: stuck.map((n) => diag(n, "sumar", "accumulator_reset")),
      solved: new Set(["marta sumar", "óscar sumar", "pablo sumar"]),
      misconceptions,
      seed: 7,
    });
    checkShape(groups, all.length);
    const mixed = groups.filter((g) => g.exercise?.id === "sumar");
    // 7 with the error and 3 who solved it: 3 groups (3 + 2 + 2 classmates), all 7 placed.
    expect(mixed).toHaveLength(3);
    expect(mixed.flatMap((g) => g.members).length).toBe(10);
    for (const g of mixed) {
      const helpers = g.members.filter((m) => ["Marta", "Óscar", "Pablo"].includes(m.name));
      expect(helpers).toHaveLength(1); // exactly one who solved it in each
    }
  });

  it("sin nadie que lo haya resuelto, todos van a grupos al azar", () => {
    const groups = buildWorkGroups({
      students,
      exercises,
      active: [diag("Hugo", "contar", "range_includes_end"), diag("Elena", "contar", "range_includes_end")],
      solved: new Set(),
      misconceptions,
      seed: 3,
    });
    checkShape(groups, students.length);
    expect(groups.every((g) => g.exercise === null && g.note === null)).toBe(true);
  });

  it("ignora «other», la confianza baja y a quien tiene su propio error para ayudar", () => {
    const groups = buildWorkGroups({
      students: ["Ana", "Bea", "Carlos"].map(student),
      exercises,
      active: [diag("Ana", "contar", "other"), diag("Bea", "contar", "range_includes_end", 0.3), diag("Carlos", "sumar", "accumulator_reset")],
      // Ana solved «sumar» but… she has no need, so she can help; Bea's low confidence is no need either.
      solved: new Set(["ana sumar", "bea sumar"]),
      misconceptions,
      seed: 5,
    });
    checkShape(groups, 3);
  });

  it("con cualquier tamaño de clase: cada alumno una vez y nunca grupos de 1", () => {
    for (let n = 2; n <= 30; n++) {
      const all = Array.from({ length: n }, (_, i) => student(`Alumno${i}`));
      const active = all.slice(0, Math.floor(n / 2)).map((s, i) => diag(s.name, i % 2 ? "contar" : "sumar", i % 2 ? "range_includes_end" : "accumulator_reset"));
      const solved = new Set(all.slice(Math.floor(n / 2)).flatMap((s) => [`${s.id} contar`, `${s.id} sumar`]));
      for (const seed of [1, 2, 3]) {
        checkShape(buildWorkGroups({ students: all, exercises, active, solved, misconceptions, seed }), n);
      }
    }
  });

  it("con muchos que lo han resuelto, grupos de 3 (1 que lo ha resuelto y 2 con el error), no parejas sueltas", () => {
    const stuck = ["Ana", "Bea", "Carlos", "Dani", "Elena", "Hugo"];
    const all = [...stuck, "Iker", "Marta", "Óscar", "Pablo", "Raquel", "Sara"].map(student);
    const groups = buildWorkGroups({
      students: all,
      exercises,
      active: stuck.map((n) => diag(n, "contar", "range_includes_end")),
      solved: new Set(["iker", "marta", "óscar", "pablo", "raquel", "sara"].map((id) => `${id} contar`)),
      misconceptions,
      seed: 11,
    });
    checkShape(groups, all.length);
    expect(groups.filter((g) => g.exercise).map((g) => g.members.length)).toEqual([3, 3, 3]);
  });

  it("con un solo alumno no hay grupos; con la misma semilla, los mismos grupos", () => {
    expect(
      buildWorkGroups({ students: [student("Ana")], exercises, active: [], solved: new Set(), misconceptions, seed: 1 }),
    ).toEqual([]);
    const input = { students, exercises, active: [], solved: new Set<string>(), misconceptions };
    expect(buildWorkGroups({ ...input, seed: 9 })).toEqual(buildWorkGroups({ ...input, seed: 9 }));
    expect(buildWorkGroups({ ...input, seed: 9 })).not.toEqual(buildWorkGroups({ ...input, seed: 10 }));
  });
});

describe("lo que se proyecta y se copia", () => {
  const groups = buildWorkGroups({
    students: ["Elena", "Hugo", "Marta"].map(student),
    exercises,
    active: [diag("Hugo", "contar", "range_includes_end"), diag("Elena", "contar", "range_includes_end")],
    solved: new Set(["marta contar"]),
    misconceptions,
    seed: 1,
  });
  const alias = (m: { id: string }) => ({ elena: "Alumno 3", hugo: "Alumno 1", marta: "Alumno 2" })[m.id] ?? "Alumno";

  it("en modo proyector, solo alias y el ejercicio: nunca el error ni quién lo sabe", () => {
    const projected = projectableGroups(groups, alias);
    const text = JSON.stringify(projected);
    expect(projected[0].members.map((m) => m.name)).toEqual(["Alumno 1", "Alumno 2", "Alumno 3"]);
    expect(projected[0].exercise?.title).toBe("Contar hasta 5");
    for (const leak of ["note", "range(n)", "resuelto", "error", "Elena", "Hugo", "Marta"]) expect(text).not.toContain(leak);
  });

  it("«Copiar» da una línea por grupo, sin la nota", () => {
    expect(workGroupsText(projectableGroups(groups, (m) => m.name))).toBe("Grupo 1: Elena, Hugo y Marta · Contar hasta 5");
  });
});
