import { describe, expect, it } from "vitest";
import { filtrarEjercicios, type EjercicioBuscable } from "./buscar";

const exercises: EjercicioBuscable[] = [
  { id: "contar-hasta-5", title: "Contar hasta 5", type: "fix", solved: true },
  { id: "cuenta-atras", title: "Cuenta atrás", type: "fix", solved: false },
  { id: "predecir-range-3", title: "¿Desde dónde cuenta range?", type: "predict", solved: false },
  { id: "ordenar-suma", title: "Ordena la suma", type: "parsons", solved: false },
];

const ids = (list: EjercicioBuscable[]) => list.map((exercise) => exercise.id);

describe("filtrarEjercicios", () => {
  it("shows every exercise with nothing typed", () => {
    expect(filtrarEjercicios(exercises, "  ")).toEqual(exercises);
  });

  it("finds by title, without caring about accents or capitals", () => {
    expect(ids(filtrarEjercicios(exercises, "ATRAS"))).toEqual(["cuenta-atras"]);
    expect(ids(filtrarEjercicios(exercises, "donde"))).toEqual(["predecir-range-3"]);
  });

  it("finds by kind of exercise, and needs every word", () => {
    expect(ids(filtrarEjercicios(exercises, "predice"))).toEqual(["predecir-range-3"]);
    expect(ids(filtrarEjercicios(exercises, "arreglar cuenta"))).toEqual(["cuenta-atras"]);
    expect(filtrarEjercicios(exercises, "bucle infinito")).toEqual([]);
  });
});
