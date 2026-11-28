// Draws the whiteboard's strokes on a canvas (#201). Same code for the teacher, the students
// and the PNG, so they all see the same lines.
import { ALTO, ANCHO, strokeWidth, type ColorId, type Stroke } from "./trazos";

export type Paleta = { fondo: string } & Record<ColorId, string>;

/**
 * Each ink in each theme. All of them have at least 3:1 contrast on their background (WCAG
 * 1.4.11, graphics): the 700s on white and the 300–400s on the dark panel.
 */
export const PALETAS: Record<"light" | "dark", Paleta> = {
  light: {
    fondo: "#ffffff",
    tinta: "#18181b",
    azul: "#0369a1",
    rojo: "#dc2626",
    verde: "#15803d",
    naranja: "#c2410c",
  },
  dark: {
    fondo: "#1b1c20",
    tinta: "#f4f4f5",
    azul: "#38bdf8",
    rojo: "#f87171",
    verde: "#4ade80",
    naranja: "#fb923c",
  },
};

/** Names for the colour buttons and for screen readers. */
export const NOMBRE_COLOR: Record<ColorId, string> = {
  tinta: "Tinta (negra en claro, blanca en oscuro)",
  azul: "Azul",
  rojo: "Rojo",
  verde: "Verde",
  naranja: "Naranja",
};

/** The theme an element is shown in: its nearest data-theme, or the system's. */
export function temaDe(element: Element): "light" | "dark" {
  const forced = element.closest("[data-theme]")?.getAttribute("data-theme");
  if (forced === "light" || forced === "dark") return forced;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/** One stroke, on a context already scaled to whiteboard units. The eraser clears what is under it. */
export function dibujarTrazo(ctx: CanvasRenderingContext2D, stroke: Stroke, paleta: Paleta) {
  const p = stroke.points;
  const width = strokeWidth(stroke);
  ctx.globalCompositeOperation = stroke.tool === "eraser" ? "destination-out" : "source-over";
  ctx.strokeStyle = ctx.fillStyle = paleta[stroke.color];
  if (p.length === 2) {
    // A tap: a dot.
    ctx.beginPath();
    ctx.arc(p[0], p[1], width / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(p[0], p[1]);
  // Through the middle of each pair of points: a smooth line instead of a broken one.
  for (let i = 2; i < p.length - 2; i += 2) {
    ctx.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2);
  }
  ctx.lineTo(p[p.length - 2], p[p.length - 1]);
  ctx.stroke();
}

/** Clears the canvas and draws every stroke, scaled to its size. Transparent background. */
export function dibujarPizarra(canvas: HTMLCanvasElement, strokes: readonly Stroke[], paleta: Paleta) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(canvas.width / ANCHO, 0, 0, canvas.height / ALTO, 0, 0);
  for (const stroke of strokes) dibujarTrazo(ctx, stroke, paleta);
  ctx.globalCompositeOperation = "source-over";
}

/**
 * The whiteboard as a PNG: light theme on white, so it prints and reads well anywhere. The
 * strokes go on a layer of their own first, so the eraser does not punch holes in the white.
 */
export function pizarraPng(strokes: readonly Stroke[]): Promise<Blob | null> {
  const layer = document.createElement("canvas");
  layer.width = ANCHO;
  layer.height = ALTO;
  dibujarPizarra(layer, strokes, PALETAS.light);
  const out = document.createElement("canvas");
  out.width = ANCHO;
  out.height = ALTO;
  const ctx = out.getContext("2d");
  if (!ctx) return Promise.resolve(null);
  ctx.fillStyle = PALETAS.light.fondo;
  ctx.fillRect(0, 0, ANCHO, ALTO);
  ctx.drawImage(layer, 0, 0);
  return new Promise((resolve) => out.toBlob(resolve, "image/png"));
}
