// Class diary for the families (#216): what the teacher sends. Pure functions, no database.
import { z } from "zod";

export const MAX_IMAGE_BYTES = 1024 * 1024; // 1 MB, the PNG itself
export const MAX_TEXT = 200;
export const ENTRADAS_FAMILIA = 10;

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const VACIA = "Escribe qué habéis aprendido hoy.";
export const textoSchema = z
  .string({ error: VACIA })
  .trim()
  .min(1, VACIA)
  .max(MAX_TEXT, `La frase puede tener como mucho ${MAX_TEXT} caracteres.`);

export type ImagenLeida = { ok: true; png: Buffer } | { ok: false; status: 400 | 413; error: string };

/**
 * The whiteboard image as it comes: a data URL («data:image/png;base64,…») or bare base64. It has
 * to be a real PNG (its signature, not just what it says it is) of 1 MB at most.
 */
export function leerImagen(valor: unknown): ImagenLeida {
  if (typeof valor !== "string" || valor.length === 0) return { ok: false, status: 400, error: "Falta la imagen de la pizarra." };
  const match = /^data:([^;,]+);base64,([\s\S]*)$/.exec(valor);
  if (match && match[1] !== "image/png") return { ok: false, status: 400, error: "La imagen tiene que ser un PNG." };
  const base64 = match ? match[2] : valor;
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(base64)) return { ok: false, status: 400, error: "La imagen no está bien codificada." };
  // Before decoding, a quick bound: base64 is 4/3 of the bytes.
  if ((base64.length * 3) / 4 > MAX_IMAGE_BYTES + 3) return { ok: false, status: 413, error: "La imagen pesa más de 1 MB." };
  const png = Buffer.from(base64, "base64");
  if (png.length > MAX_IMAGE_BYTES) return { ok: false, status: 413, error: "La imagen pesa más de 1 MB." };
  if (png.length < PNG_SIGNATURE.length || !png.subarray(0, 8).equals(PNG_SIGNATURE)) {
    return { ok: false, status: 400, error: "La imagen tiene que ser un PNG." };
  }
  return { ok: true, png };
}

/** «29 de noviembre», in the server's time zone (the families see the day it was sent). */
export function fechaDiario(date: Date, timeZone?: string): string {
  return date.toLocaleDateString("es-ES", { day: "numeric", month: "long", timeZone });
}
