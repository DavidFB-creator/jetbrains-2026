import { describe, expect, it } from "vitest";
import { pickToResolve, type ApiCell, type ApiGroup } from "./resolver";

const groups: ApiGroup[] = [
  {
    category: "range_includes_end",
    name: "Cree que range(n) incluye n",
    students: [
      { id: "a", name: "Ana" },
      { id: "b", name: "Bea" },
      { id: "c", name: "Carla" },
    ],
  },
  { category: "off_by_one", name: "Se pasa o se queda corto por uno", students: [{ id: "d", name: "Dani" }] },
];
const cells: ApiCell[] = [
  { studentId: "a", exerciseId: "e1", state: "stuck", attempts: 3 },
  { studentId: "a", exerciseId: "e2", state: "stuck", attempts: 3 },
  { studentId: "b", exerciseId: "e1", state: "in_progress", attempts: 1 },
  { studentId: "b", exerciseId: "e3", state: "solved", attempts: 1 },
  { studentId: "c", exerciseId: "e1", state: "in_progress", attempts: 2 },
  { studentId: "d", exerciseId: "e4", state: "in_progress", attempts: 1 },
];

describe("pickToResolve", () => {
  it("por defecto coge el grupo más grande y deja a los atascados para el final", () => {
    expect(pickToResolve(groups, cells, 2)).toEqual({
      category: "range_includes_end",
      name: "Cree que range(n) incluye n",
      students: [
        { id: "b", name: "Bea", exerciseIds: ["e1"] },
        { id: "c", name: "Carla", exerciseIds: ["e1"] },
      ],
    });
  });

  it("solo resuelve los ejercicios empezados y sin resolver", () => {
    expect(pickToResolve(groups, cells, 5)?.students.map((s) => s.exerciseIds)).toEqual([["e1"], ["e1"], ["e1", "e2"]]);
  });

  it("acepta un grupo concreto y devuelve null si no existe", () => {
    expect(pickToResolve(groups, cells, 1, "off_by_one")?.students).toEqual([{ id: "d", name: "Dani", exerciseIds: ["e4"] }]);
    expect(pickToResolve(groups, cells, 1, "assign_vs_compare")).toBeNull();
    expect(pickToResolve([], cells, 1)).toBeNull();
  });
});
