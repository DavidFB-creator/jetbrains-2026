import { describe, expect, it } from "vitest";
import { ANCLAS, CAPAS, COLORES, COLORES_SECRETOS, OBJETOS, RANURAS } from "./catalogo";

// WCAG relative luminance and contrast ratio.
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};
// The canvas and the panels of the app (components/ui/estilos.ts), in light and dark.
const FONDOS = ["#ffffff", "#eceef2", "#1b1c20", "#0d0e11"];

describe("catálogo de los alumnitos: Kodee personalizado (#214)", () => {
  it("12 colores con ids únicos, y el morado de Kodee entre ellos", () => {
    expect(COLORES).toHaveLength(12);
    expect(new Set(COLORES.map((c) => c.id)).size).toBe(12);
    expect(COLORES.find((c) => c.id === "morado")?.cuerpo).toBe("#7F52FF");
  });

  it("Kodee no tiene contorno: cada color se distingue en claro y en oscuro, al menos 3:1", () => {
    for (const c of [...COLORES, ...COLORES_SECRETOS]) for (const fondo of FONDOS) expect(contrast(c.cuerpo, fondo), `${c.id} sobre ${fondo}`).toBeGreaterThanOrEqual(3);
  });

  it("las anclas están dentro del lienzo, y la cara (el visor) no está dentro de ninguna otra", () => {
    for (const [nombre, a] of Object.entries(ANCLAS)) {
      expect(a.x0 >= 0 && a.y0 >= 0 && a.x1 <= 256 && a.y1 <= 256 && a.x0 < a.x1 && a.y0 < a.y1, nombre).toBe(true);
    }
    const { cara } = ANCLAS;
    for (const r of RANURAS) {
      const a = ANCLAS[r];
      const solapa = a.x0 < cara.x1 && cara.x0 < a.x1 && a.y0 < cara.y1 && cara.y0 < a.y1;
      expect(solapa, `${r} tapa la cara`).toBe(false);
    }
  });

  it("las capas: primero el Kodee oficial y encima las cuatro ranuras", () => {
    expect(CAPAS[0]).toBe("kodee");
    expect([...CAPAS].slice(1).sort()).toEqual([...RANURAS].sort());
  });

  it("cada objeto solo tiene id, nombre, archivo y ranura (nada de premios ni rarezas)", () => {
    for (const r of RANURAS) for (const o of OBJETOS[r]) {
      expect(Object.keys(o).sort()).toEqual(["archivo", "id", "nombre", "ranura"]);
      expect(o.ranura).toBe(r);
    }
  });
});
