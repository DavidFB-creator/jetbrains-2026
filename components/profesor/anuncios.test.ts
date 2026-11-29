import { describe, expect, it } from "vitest";
import { tDe } from "@/lib/i18n/traducir";
import * as anuncios from "./anuncios";
import type { GroupSize, MarkProgress } from "./anuncios";

// In Spanish, the language these tests were written in; the other two at the end (#273).
const es = tDe("es");
const groupChanges = (a: GroupSize[], b: GroupSize[]) => anuncios.groupChanges(a, b, es);
const markChanges = (a: MarkProgress[], b: MarkProgress[]) => anuncios.markChanges(a, b, es);
const countChange = (label: string, a: number, b: number) => anuncios.countChange(label, a, b, es);
const connectionChange = (a: boolean, b: boolean) => anuncios.connectionChange(a, b, es);

const range = { category: "range_includes_end", name: "Cree que range(n) incluye n" };
const acc = { category: "accumulator_reset", name: "Reinicia el acumulador dentro del bucle" };

describe("groupChanges", () => {
  it("sin cambios, nada que decir (el refresco de cada 3 s no se anuncia)", () => {
    const groups = [{ ...range, size: 5 }];
    expect(groupChanges(groups, [{ ...range, size: 5 }])).toEqual([]);
  });

  it("un grupo que baja, uno nuevo y uno que se vacía", () => {
    expect(
      groupChanges(
        [
          { ...range, size: 5 },
          { ...acc, size: 1 },
        ],
        [
          { ...range, size: 4 },
          { category: "off_by_one", name: "Se pasa o se queda corto por uno", size: 1 },
        ],
      ),
    ).toEqual([
      "«Cree que range(n) incluye n»: ahora 4 alumnos",
      "Nuevo error repetido: «Se pasa o se queda corto por uno», 1 alumno",
      "«Reinicia el acumulador dentro del bucle»: ya no queda nadie",
    ]);
  });
});

describe("markChanges", () => {
  const mark = (solved: number, explainedAt = "2026-11-28T17:00:00.000Z"): MarkProgress => ({
    ...range,
    explainedAt,
    total: 5,
    solved,
  });

  it("«X de N» que sube", () => {
    expect(markChanges([mark(1)], [mark(2)])).toEqual([
      "«Cree que range(n) incluye n»: 2 de 5 lo han resuelto desde la explicación",
    ]);
    expect(markChanges([mark(0)], [mark(1)])).toEqual([
      "«Cree que range(n) incluye n»: 1 de 5 lo ha resuelto desde la explicación",
    ]);
  });

  it("una marca nueva o sustituida no se anuncia aquí (ya lo dice su botón)", () => {
    expect(markChanges([], [mark(0)])).toEqual([]);
    expect(markChanges([mark(3)], [mark(0, "2026-11-28T17:30:00.000Z")])).toEqual([]);
  });
});

describe("countChange y connectionChange", () => {
  it("solo cuando cambia", () => {
    expect(countChange("Necesitan apoyo", 3, 3)).toEqual([]);
    expect(countChange("Necesitan apoyo", 3, 4)).toEqual(["Necesitan apoyo: ahora 4 alumnos"]);
    expect(connectionChange(false, false)).toEqual([]);
    expect(connectionChange(false, true)).toEqual(["Sin conexión con el servidor: se muestran los últimos datos"]);
    expect(connectionChange(true, false)).toEqual(["Conexión recuperada"]);
  });
});

describe("en catalán y en inglés (#273)", () => {
  it("los mismos avisos, en el idioma elegido", () => {
    const sizes = [{ ...range, size: 2 }];
    expect(anuncios.groupChanges([], sizes, tDe("ca"))).toEqual(["Nou error repetit: «Cree que range(n) incluye n», 2 alumnes"]);
    expect(anuncios.countChange("Need support", 1, 1 + 1, tDe("en"))).toEqual(["Need support: now 2 students"]);
    expect(anuncios.connectionChange(true, false, tDe("ca"))).toEqual(["Connexió recuperada"]);
  });
});
