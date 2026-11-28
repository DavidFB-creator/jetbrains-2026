import { describe, expect, it } from "vitest";
import { addPoint, ALTO, ANCHO, MAX_NUMEROS, strokeWidth, toBoard } from "./trazos";

describe("trazos de la pizarra (#201)", () => {
  it("pasa la posición del puntero a la pizarra de 1600×900, sea cual sea su tamaño en pantalla", () => {
    const box = { left: 100, top: 50, width: 800, height: 450 };
    expect(toBoard(100, 50, box)).toEqual([0, 0]);
    expect(toBoard(900, 500, box)).toEqual([ANCHO, ALTO]);
    expect(toBoard(500, 275, box)).toEqual([800, 450]);
  });

  it("redondea los puntos y los deja dentro de la pizarra", () => {
    const points: number[] = [];
    addPoint(points, 10.4, 20.6);
    addPoint(points, -30, 2000);
    expect(points).toEqual([10, 21, 0, ALTO]);
  });

  it("se salta los puntos que casi tocan al anterior", () => {
    const points: number[] = [];
    expect(addPoint(points, 100, 100)).toBe(true);
    expect(addPoint(points, 101, 100)).toBe(false);
    expect(addPoint(points, 104, 100)).toBe(true);
    expect(points).toEqual([100, 100, 104, 100]);
  });

  it("un trazo no pasa del máximo de números", () => {
    const points = Array<number>(MAX_NUMEROS).fill(0);
    expect(addPoint(points, 500, 500)).toBe(false);
    expect(points).toHaveLength(MAX_NUMEROS);
  });

  it("la goma es más ancha que el lápiz del mismo grosor", () => {
    expect(strokeWidth({ tool: "pen", size: 0 })).toBeLessThan(strokeWidth({ tool: "pen", size: 2 }));
    expect(strokeWidth({ tool: "eraser", size: 0 })).toBeGreaterThan(strokeWidth({ tool: "pen", size: 0 }));
  });
});
