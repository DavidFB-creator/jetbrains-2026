import { describe, expect, it } from "vitest";
import { tDe } from "@/lib/i18n/traducir";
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

  it("tampoco con tabuladores o saltos de línea, que el navegador quita de la URL (R1-1)", () => {
    // ?siguiente=/%09/x and /%0a/x arrive decoded: "/\t/x", "/\n/x".
    for (const bad of ["/\t/malo.example", "/\n/malo.example", "/\r\n/malo.example", "/\\\\malo.example", "/ \t/malo.example"]) {
      expect(nextPath(bad)).toBe("/profesor");
    }
  });

  it("solo páginas del profesor de esta app", () => {
    expect(nextPath("/alumno")).toBe("/profesor");
    expect(nextPath("/api/clase/mapa")).toBe("/profesor");
    expect(nextPath("/profesorado")).toBe("/profesor");
    expect(nextPath("/profesor/../alumno")).toBe("/profesor");
    expect(nextPath("/profesor/resumen#cifras")).toBe("/profesor/resumen#cifras");
  });
});

describe("describePath", () => {
  it("dice en palabras adónde irá el profesor", () => {
    const es = tDe("es");
    expect(describePath("/profesor", es)).toBe("al panel de la clase");
    expect(describePath("/profesor?proyector=1", es)).toBe("al panel de la clase");
    expect(describePath("/profesor/resumen", es)).toBe("al resumen de la clase");
    expect(describePath("/profesor/otra", es)).toBe("a /profesor/otra");
    expect(describePath("/profesor", tDe("ca"))).toBe("al tauler de la classe");
    expect(describePath("/profesor/resumen", tDe("en"))).toBe("to the class summary");
  });
});
