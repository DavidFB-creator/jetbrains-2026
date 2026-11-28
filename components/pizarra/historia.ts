// Undo and redo for the teacher's whiteboard (#201). Each step keeps the whole list of
// strokes (the lists share their strokes, so it costs little). «Borrar todo» is a step too:
// Deshacer brings the drawing back.
import type { Stroke } from "./trazos";

/** How many steps back Deshacer can go. */
export const PASOS = 100;

export type Historia = { strokes: Stroke[]; undo: Stroke[][]; redo: Stroke[][] };
export type Accion = { type: "trazo"; stroke: Stroke } | { type: "borrar" } | { type: "deshacer" } | { type: "rehacer" };

export const historiaInicial = (strokes: Stroke[]): Historia => ({ strokes, undo: [], redo: [] });

export function historia(h: Historia, accion: Accion): Historia {
  switch (accion.type) {
    case "trazo":
      return { strokes: [...h.strokes, accion.stroke], undo: [...h.undo, h.strokes].slice(-PASOS), redo: [] };
    case "borrar":
      if (h.strokes.length === 0) return h;
      return { strokes: [], undo: [...h.undo, h.strokes].slice(-PASOS), redo: [] };
    case "deshacer": {
      const previous = h.undo.at(-1);
      if (!previous) return h;
      return { strokes: previous, undo: h.undo.slice(0, -1), redo: [...h.redo, h.strokes] };
    }
    case "rehacer": {
      const next = h.redo.at(-1);
      if (!next) return h;
      return { strokes: next, undo: [...h.undo, h.strokes], redo: h.redo.slice(0, -1) };
    }
  }
}
