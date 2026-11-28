// «¿Cómo te ha ido?» (#222): when to invite the student to answer. Pure functions.
// The invitation comes once per session: after 20 minutes, or as soon as every exercise is
// solved. Closing it means «not now», for the rest of the session. If the student already
// answered in the last 2 hours (what the teacher sees, MOOD_WINDOW_MS), it doesn't come.
import { MOOD_WINDOW_MS } from "@/lib/clase/animo";

export const INVITAR_TRAS_MS = 20 * 60_000;

export function debeInvitar(s: {
  todoResuelto: boolean;
  /** When this session started on /alumno (sessionStorage). */
  inicioMs: number;
  ahoraMs: number;
  /** The student closed it in this session. */
  cerrada: boolean;
  /** When the student last answered, or null. */
  ultimaRespuestaMs: number | null;
}): boolean {
  if (s.cerrada) return false;
  if (s.ultimaRespuestaMs !== null && s.ahoraMs - s.ultimaRespuestaMs < MOOD_WINDOW_MS) return false;
  return s.todoResuelto || s.ahoraMs - s.inicioMs >= INVITAR_TRAS_MS;
}

/** How long until the 20 minutes are up (0 if they already are). */
export const msHastaInvitar = (inicioMs: number, ahoraMs: number) => Math.max(0, inicioMs + INVITAR_TRAS_MS - ahoraMs);
