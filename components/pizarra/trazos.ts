// The teacher's whiteboard (#201): what a stroke is, shared by the teacher's page, the
// students' read-only view and the API. Points live in a fixed 1600×900 space (16:9, like
// the projector), so every screen draws the same thing whatever its size.
import { z } from "zod";

export const ANCHO = 1600;
export const ALTO = 900;

/** Ink colours, stored by name: each screen draws them in its own theme (dibujar.ts). */
export const COLORES = ["tinta", "azul", "rojo", "verde", "naranja"] as const;
export type ColorId = (typeof COLORES)[number];

/** Pen widths (thin, medium, thick) in whiteboard units. The eraser is GOMA times wider. */
export const GROSORES = [4, 9, 18] as const;
export const GOMA = 4;

export const MAX_TRAZOS = 3000;
/** Numbers in one stroke (two per point). */
export const MAX_NUMEROS = 8000;
/** Largest body PUT /api/clase/pizarra accepts. */
export const MAX_BYTES = 500_000;

export const strokeSchema = z.object({
  tool: z.enum(["pen", "eraser"]),
  color: z.enum(COLORES),
  size: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  /** x0, y0, x1, y1…: whole numbers inside the whiteboard. */
  points: z
    .array(z.number().int().min(0).max(ANCHO))
    .min(2)
    .max(MAX_NUMEROS)
    .refine((p) => p.length % 2 === 0 && p.every((v, i) => i % 2 === 0 || v <= ALTO), {
      message: "Los puntos van de dos en dos (x, y) y dentro de la pizarra.",
    }),
});

export type Stroke = z.infer<typeof strokeSchema>;

export const strokesSchema = z.array(strokeSchema).max(MAX_TRAZOS);

/** Body of PUT /api/clase/pizarra. */
export const whiteboardBodySchema = z.object({ strokes: strokesSchema, shared: z.boolean() });
export type WhiteboardBody = z.infer<typeof whiteboardBodySchema>;

/** GET /api/pizarra: the strokes only while the teacher shares them. */
export type WhiteboardResponse = { shared: false } | { shared: true; updatedAt: string; strokes: Stroke[] };

/** Width of a stroke, in whiteboard units. */
export function strokeWidth(stroke: Pick<Stroke, "tool" | "size">): number {
  return GROSORES[stroke.size] * (stroke.tool === "eraser" ? GOMA : 1);
}

/** Where a pointer is, in whiteboard units, given the box the whiteboard is drawn in. */
export function toBoard(
  clientX: number,
  clientY: number,
  box: { left: number; top: number; width: number; height: number },
): [number, number] {
  return [((clientX - box.left) / box.width) * ANCHO, ((clientY - box.top) / box.height) * ALTO];
}

/**
 * Adds a point to a stroke, rounded and kept inside the whiteboard. Skips it when it is
 * closer than `minDistance` to the last one: the same line with fewer numbers to send.
 * Returns whether it was added.
 */
export function addPoint(points: number[], x: number, y: number, minDistance = 2): boolean {
  if (points.length >= MAX_NUMEROS) return false;
  const px = Math.round(Math.min(ANCHO, Math.max(0, x)));
  const py = Math.round(Math.min(ALTO, Math.max(0, y)));
  const n = points.length;
  if (n >= 2 && Math.hypot(px - points[n - 2], py - points[n - 1]) < minDistance) return false;
  points.push(px, py);
  return true;
}
