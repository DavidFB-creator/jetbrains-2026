import { describe, expect, it } from "vitest";
import { ANCLAS, ANTENAS, CAPAS, COLORES, OBJETOS, OJOS, RANURAS } from "./catalogo";

// WCAG relative luminance and contrast ratio.
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};
// The canvas and the panels of the app (components/ui/estilos.ts), in light and dark.
const CLAROS = ["#ffffff", "#eceef2"];
const OSCUROS = ["#1b1c20", "#0d0e11"];

describe("catálogo de los alumnitos (#214)", () => {
  it("8 colores, 4 ojos y 3 antenas, con ids únicos", () => {
    expect([COLORES.length, OJOS.length, ANTENAS.length]).toEqual([8, 4, 3]);
    for (const lista of [COLORES, OJOS, ANTENAS]) expect(new Set(lista.map((x) => x.id)).size).toBe(lista.length);
  });

  it("cada color se distingue en claro (por su borde) y en oscuro (por su relleno): al menos 3:1", () => {
    for (const c of COLORES) {
      for (const fondo of CLAROS) expect(contrast(c.borde, fondo), `${c.id} borde sobre ${fondo}`).toBeGreaterThanOrEqual(3);
      for (const fondo of OSCUROS) expect(contrast(c.cuerpo, fondo), `${c.id} cuerpo sobre ${fondo}`).toBeGreaterThanOrEqual(3);
    }
  });

  it("las anclas cubren el lienzo de arriba abajo, sin huecos ni solapes, y la cara tiene la suya", () => {
    const franjas = Object.values(ANCLAS).sort((a, b) => a.y0 - b.y0);
    expect(franjas[0].y0).toBe(0);
    expect(franjas.at(-1)!.y1).toBe(256);
    for (let i = 1; i < franjas.length; i++) expect(franjas[i].y0).toBe(franjas[i - 1].y1);
    for (const r of RANURAS) expect(ANCLAS[r]).toBeDefined();
  });

  it("las capas incluyen las tres ranuras, y la cara va por encima del traje", () => {
    for (const r of RANURAS) expect(CAPAS).toContain(r);
    expect(CAPAS.indexOf("cara")).toBeGreaterThan(CAPAS.indexOf("traje"));
    expect(CAPAS.indexOf("sombrero")).toBe(CAPAS.length - 1);
  });

  it("las ranuras empiezan vacías (los disfraces llegan en otra issue) y sin premios: solo id, nombre y archivo", () => {
    for (const r of RANURAS) for (const o of OBJETOS[r]) expect(Object.keys(o).sort()).toEqual(["archivo", "id", "nombre"]);
  });
});
