import { describe, expect, it } from "vitest";
import type { Misconception } from "@/lib/types";
import type { GroupDiagnosis } from "./grupos";
import {
  buildWorkGroups,
  groupSizes,
  projectableGroups,
  WORK_GROUP_MIN,
  WORK_GROUP_SIZES,
  parseWorkGroupSize,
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

function checkShape(groups: WorkGroup[], studentCount: number, size = 3) {
  const ids = everyId(groups);
  expect(new Set(ids).size).toBe(ids.length); // nobody twice
  expect(ids).toHaveLength(studentCount); // nobody left out
  for (const g of groups) {
    expect(g.members.length).toBeGreaterThanOrEqual(WORK_GROUP_MIN);
    // The chosen size; one more only when a single one would be left over (#305).
    expect(g.members.length).toBeLessThanOrEqual(size + 1);
  }
}

describe("groupSizes (#305)", () => {
  it("grupos del tamaño elegido; el último, los que sobran", () => {
    expect(groupSizes(23, 4)).toEqual([4, 4, 4, 4, 4, 3]);
    expect(groupSizes(24, 4)).toEqual([4, 4, 4, 4, 4, 4]);
    expect(groupSizes(8, 3)).toEqual([3, 3, 2]);
  });

  it("nunca un grupo de 1: si sobraría uno solo, se suma al grupo anterior", () => {
    expect(groupSizes(21, 4)).toEqual([4, 4, 4, 4, 5]);
    expect(groupSizes(7, 3)).toEqual([3, 4]);
    expect(groupSizes(5, 2)).toEqual([2, 3]);
  });

  it("con menos alumnos que el tamaño, un solo grupo; con menos de 2, ninguno", () => {
    expect(groupSizes(0, 4)).toEqual([]);
    expect(groupSizes(1, 4)).toEqual([]);
    expect(groupSizes(2, 6)).toEqual([2]);
    expect(groupSizes(5, 6)).toEqual([5]);
  });

  it("con cualquier tamaño de 2 a 6 y cualquier clase: todos una vez, nunca de 1", () => {
    for (const size of WORK_GROUP_SIZES) {
      for (let n = 2; n <= 40; n++) {
        const sizes = groupSizes(n, size);
        expect(sizes.reduce((x, y) => x + y, 0)).toBe(n);
        expect(Math.min(...sizes)).toBeGreaterThanOrEqual(2);
        expect(Math.max(...sizes)).toBeLessThanOrEqual(size + 1);
        // All of the chosen size except, at most, the last one.
        expect(sizes.slice(0, -1).every((x) => x === size)).toBe(true);
      }
    }
  });

  it("un tamaño de fuera que no vale se queda en 3", () => {
    expect(parseWorkGroupSize("4")).toBe(4);
    expect(parseWorkGroupSize(6)).toBe(6);
    for (const bad of [null, "", "1", "7", "04", "x", 2.5]) expect(parseWorkGroupSize(bad)).toBe(3);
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

  it("sin datos, todos al azar en grupos del tamaño elegido (#305)", () => {
    const sizes = (n: number, size: number) =>
      buildWorkGroups({
        students: Array.from({ length: n }, (_, i) => student(`Alumno${i}`)),
        exercises,
        active: [],
        solved: new Set(),
        misconceptions,
        seed: 4,
        size,
      }).map((g) => g.members.length);
    expect(sizes(23, 4)).toEqual([4, 4, 4, 4, 4, 3]);
    expect(sizes(21, 4)).toEqual([4, 4, 4, 4, 5]);
  });

  it("con datos y cualquier tamaño de 2 a 6: cada alumno una vez y nunca grupos de 1", () => {
    for (const size of WORK_GROUP_SIZES) {
      for (let n = 2; n <= 30; n++) {
        const all = Array.from({ length: n }, (_, i) => student(`Alumno${i}`));
        const active = all.slice(0, Math.floor(n / 2)).map((s, i) => diag(s.name, i % 2 ? "contar" : "sumar", i % 2 ? "range_includes_end" : "accumulator_reset"));
        const solved = new Set(all.slice(Math.floor(n / 2)).flatMap((s) => [`${s.id} contar`, `${s.id} sumar`]));
        for (const seed of [1, 2, 3]) {
          const groups = buildWorkGroups({ students: all, exercises, active, solved, misconceptions, seed, size });
          checkShape(groups, n, size);
          // Always the shape of groupSizes: of the chosen size, the last one whoever is left.
          expect(groups.map((g) => g.members.length)).toEqual(groupSizes(n, size));
          // Every group with someone who solved it has exactly one who did.
          for (const g of groups.filter((g) => g.exercise)) expect(g.note).toMatch(/ya lo ha resuelto/);
        }
      }
    }
  });

  it("un error con pocos alumnos deja sitio: se llena con los demás y solo el último grupo es más pequeño (#305)", () => {
    // 1 with each error (2 groups of 2 before), and 9 more with nothing pending: 13 in 4s.
    const all = ["Ana", "Bea", "Carlos", "Dani", "Elena", "Hugo", "Iker", "Marta", "Nora", "Óscar", "Pablo", "Raquel", "Sara"].map(student);
    const groups = buildWorkGroups({
      students: all,
      exercises,
      active: [diag("Ana", "contar", "range_includes_end"), diag("Bea", "sumar", "accumulator_reset")],
      solved: new Set(["marta contar", "óscar sumar"]),
      misconceptions,
      seed: 6,
      size: 4,
    });
    checkShape(groups, all.length, 4);
    expect(groups.map((g) => g.members.length)).toEqual([4, 4, 5]);
    // Who joined a group with an exercise is in the note, as «también».
    for (const g of groups.filter((g) => g.exercise)) expect(g.note).toMatch(/También va /);
  });

  it("de 4: 1 que lo ha resuelto y 3 con el error", () => {
    const stuck = ["Ana", "Bea", "Carlos", "Dani", "Elena", "Hugo"];
    const all = [...stuck, "Iker", "Marta", "Óscar", "Pablo"].map(student);
    const groups = buildWorkGroups({
      students: all,
      exercises,
      active: stuck.map((n) => diag(n, "contar", "range_includes_end")),
      solved: new Set(["iker", "marta", "óscar", "pablo"].map((id) => `${id} contar`)),
      misconceptions,
      seed: 2,
      size: 4,
    });
    checkShape(groups, all.length, 4);
    expect(groups.filter((g) => g.exercise).map((g) => g.members.length)).toEqual([4, 4]);
    // The 2 who solved it and are left over: a group of 2 at random.
    expect(groups.filter((g) => !g.exercise).map((g) => g.members.length)).toEqual([2]);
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
