import { describe, expect, it } from "vitest";
import { tDe } from "@/lib/i18n/traducir";
import { filtrarEjercicios, type EjercicioBuscable } from "./buscar";

const es = tDe("es");

const exercises: EjercicioBuscable[] = [
  { id: "contar-hasta-5", title: "Contar hasta 5", type: "fix", solved: true },
  { id: "cuenta-atras", title: "Cuenta atrás", type: "fix", solved: false },
  { id: "predecir-range-3", title: "¿Desde dónde cuenta range?", type: "predict", solved: false },
  { id: "ordenar-suma", title: "Ordena la suma", type: "parsons", solved: false },
];

const ids = (list: EjercicioBuscable[]) => list.map((exercise) => exercise.id);

describe("filtrarEjercicios", () => {
  it("shows every exercise with nothing typed", () => {
    expect(filtrarEjercicios(exercises, "  ", es)).toEqual(exercises);
  });

  it("finds by title, without caring about accents or capitals", () => {
    expect(ids(filtrarEjercicios(exercises, "ATRAS", es))).toEqual(["cuenta-atras"]);
    expect(ids(filtrarEjercicios(exercises, "donde", es))).toEqual(["predecir-range-3"]);
  });

  it("finds by kind of exercise, and needs every word", () => {
    expect(ids(filtrarEjercicios(exercises, "predice", es))).toEqual(["predecir-range-3"]);
    expect(ids(filtrarEjercicios(exercises, "arreglar cuenta", es))).toEqual(["cuenta-atras"]);
    expect(filtrarEjercicios(exercises, "bucle infinito", es)).toEqual([]);
  });
});

// #272: the kind of exercise is searched in the student's language.
describe("filtrarEjercicios en catalán e inglés", () => {
  it("encuentra el tipo en el idioma de t()", () => {
    expect(ids(filtrarEjercicios(exercises, "prediu", tDe("ca")))).toEqual(["predecir-range-3"]);
    expect(ids(filtrarEjercicios(exercises, "order", tDe("en")))).toEqual(["ordenar-suma"]);
    expect(filtrarEjercicios(exercises, "predice", tDe("en"))).toEqual([]);
  });
});
