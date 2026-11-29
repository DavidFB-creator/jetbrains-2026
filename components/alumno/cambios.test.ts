import { describe, expect, it } from "vitest";
import { tDe } from "@/lib/i18n/traducir";
import { compararCodigo, resumenCambios } from "./cambios";

const original = "for i in range(1, 5):\n    print(i)\n";

describe("compararCodigo", () => {
  it("finds nothing when the code is the same, ignoring trailing spaces and blank last lines", () => {
    expect(compararCodigo(original, "for i in range(1, 5):  \n    print(i)\n\n")).toEqual({ marcas: new Map(), total: 0 });
  });

  it("marks a changed line", () => {
    const cambios = compararCodigo(original, "for i in range(1, 6):\n    print(i)\n");
    expect(cambios.marcas).toEqual(new Map([[1, "cambiada"]]));
    expect(cambios.total).toBe(1);
  });

  it("marks an inserted line without marking the ones below it", () => {
    const cambios = compararCodigo(original, "x = 0\nfor i in range(1, 5):\n    print(i)\n");
    expect(cambios.marcas).toEqual(new Map([[1, "nueva"]]));
    expect(cambios.total).toBe(1);
  });

  it("marks where a line was deleted", () => {
    const cambios = compararCodigo("a = 1\nb = 2\nprint(a)\n", "a = 1\nprint(a)\n");
    expect(cambios.marcas).toEqual(new Map([[2, "borrada"]]));
    expect(cambios.total).toBe(1);
  });

  it("counts a deleted line at the end", () => {
    const cambios = compararCodigo("a = 1\nprint(a)\n", "a = 1\n");
    expect(cambios.marcas).toEqual(new Map([[1, "borrada"]]));
    expect(cambios.total).toBe(1);
  });
});

describe("resumenCambios", () => {
  it("says how many lines changed, in Spanish", () => {
    expect(resumenCambios(0, tDe("es"))).toBeNull();
    expect(resumenCambios(1, tDe("es"))).toBe("1 línea cambiada");
    expect(resumenCambios(3, tDe("es"))).toBe("3 líneas cambiadas");
    // #272
    expect(resumenCambios(3, tDe("ca"))).toBe("3 línies canviades");
    expect(resumenCambios(1, tDe("en"))).toBe("1 line changed");
  });
});
