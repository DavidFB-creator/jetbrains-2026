import { describe, expect, it } from "vitest";
import { describePath, nextPath } from "./formulario";

describe("nextPath", () => {
  it("vuelve a la página pedida si es de esta app", () => {
    expect(nextPath("/profesor/resumen")).toBe("/profesor/resumen");
    expect(nextPath("/profesor?proyector=1")).toBe("/profesor?proyector=1");
  });

  it("nunca lleva a otro sitio: sin parámetro, otra web o rutas raras, al panel", () => {
    for (const bad of [null, "", "https://malo.example", "//malo.example", "/\\malo.example", "profesor"]) {
      expect(nextPath(bad)).toBe("/profesor");
    }
  });
});

describe("describePath", () => {
  it("dice en palabras adónde irá el profesor", () => {
    expect(describePath("/profesor")).toBe("al panel de la clase");
    expect(describePath("/profesor?proyector=1")).toBe("al panel de la clase");
    expect(describePath("/profesor/resumen")).toBe("al resumen de la clase");
    expect(describePath("/profesor/otra")).toBe("a /profesor/otra");
  });
});
