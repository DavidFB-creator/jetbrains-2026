// Office hours and messages to the teacher (#200), for the family's page and the student's
// panel. Pure functions: what the screens say about the timetable and the messages.
import type { OfficeHoursStatus, Slot } from "@/lib/tutorias/horario";
import type { OwnMessage } from "@/lib/tutorias/servidor";

export type { OfficeHoursStatus, OwnMessage, Slot };

const DIAS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];

/** A valid IANA time zone for Intl, or undefined (the browser's) if the server said «local». */
function zona(timeZone: string): string | undefined {
  try {
    new Intl.DateTimeFormat("es-ES", { timeZone });
    return timeZone;
  } catch {
    return undefined;
  }
}

/** «lunes de 16:00 a 17:00». */
export const describirTramo = (slot: Slot) => `${DIAS[slot.weekday - 1]} de ${slot.start} a ${slot.end}`;

/** «martes 16:00», in the server's time zone (the timetable's). */
export function proximaTutoria(nextOpen: string, timeZone: string): string {
  const fecha = new Date(nextOpen);
  const opciones = { timeZone: zona(timeZone) } as const;
  const dia = new Intl.DateTimeFormat("es-ES", { ...opciones, weekday: "long" }).format(fecha);
  const hora = new Intl.DateTimeFormat("es-ES", { ...opciones, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(fecha);
  return `${dia} ${hora}`;
}

/**
 * The line about the timetable. With `openNow`, never `nextOpen`: while it is open it points
 * to the next week (contract of GET /api/tutorias/horario).
 */
export function estadoHorario(horario: OfficeHoursStatus): { abierto: boolean; texto: string } {
  if (horario.openNow) return { abierto: true, texto: "Ahora está atendiendo" };
  if (!horario.nextOpen) return { abierto: false, texto: "El profe todavía no ha puesto horario de tutorías" };
  return { abierto: false, texto: `Próxima tutoría: ${proximaTutoria(horario.nextOpen, horario.timeZone)}` };
}

/** «28 nov., 16:05», for when a message was sent or answered. */
export function cuando(iso: string, timeZone?: string): string {
  return new Intl.DateTimeFormat("es-ES", {
    timeZone: timeZone ? zona(timeZone) : undefined,
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));
}

/** «hoy», «ayer» or «el martes 25 de noviembre»: the last day the student worked. */
export function ultimoDia(iso: string, ahora: Date, timeZone?: string): string {
  const tz = timeZone ? zona(timeZone) : undefined;
  const dia = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  const fecha = new Date(iso);
  if (dia(fecha) === dia(ahora)) return "hoy";
  if (dia(fecha) === dia(new Date(ahora.getTime() - 24 * 60 * 60 * 1000))) return "ayer";
  return `el ${new Intl.DateTimeFormat("es-ES", { timeZone: tz, weekday: "long", day: "numeric", month: "long" }).format(fecha).replace(",", "")}`;
}

/** The ids of the messages that have a reply this browser has not shown yet. */
export function respuestasSinVer(mensajes: readonly OwnMessage[], vistas: ReadonlySet<number>): number[] {
  return mensajes.filter((m) => m.reply !== null && !vistas.has(m.id)).map((m) => m.id);
}

/** localStorage key with the ids of the replies already shown (a per-browser convenience). */
export const CLAVE_VISTAS = "radar-respuestas-vistas";

export function leerVistas(): Set<number> {
  try {
    const raw = JSON.parse(localStorage.getItem(CLAVE_VISTAS) ?? "[]");
    return new Set(Array.isArray(raw) ? raw.filter((n): n is number => Number.isInteger(n)) : []);
  } catch {
    return new Set(); // storage blocked: every reply looks new, which is harmless
  }
}

export function guardarVistas(ids: Iterable<number>) {
  try {
    localStorage.setItem(CLAVE_VISTAS, JSON.stringify([...new Set(ids)].slice(-500)));
  } catch {
    // Not remembered: the reply will look new again next time.
  }
}
