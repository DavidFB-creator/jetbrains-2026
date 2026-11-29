// Office hours and messages to the teacher (#200), for the family's page and the student's
// panel. Pure functions: what the screens say about the timetable and the messages, in the
// language of `t` and `idioma` (#272).
import type { Idioma } from "@/lib/i18n/idiomas";
import type { T } from "@/lib/i18n/tipos";
import type { OfficeHoursStatus, Slot } from "@/lib/tutorias/horario";
import type { OwnMessage } from "@/lib/tutorias/servidor";

export type { OfficeHoursStatus, OwnMessage, Slot };

/** The locale of each language for dates and times: British English (#265). */
export const LOCALE: Record<Idioma, string> = { ca: "ca-ES", es: "es-ES", en: "en-GB" };

/** A valid IANA time zone for Intl, or undefined (the browser's) if the server said «local». */
function zona(timeZone: string): string | undefined {
  try {
    new Intl.DateTimeFormat("es-ES", { timeZone });
    return timeZone;
  } catch {
    return undefined;
  }
}

/** «lunes», «dilluns», «Monday»: day 1 is Monday, as in the timetable. 2024-01-01 was a Monday. */
function nombreDia(weekday: number, idioma: Idioma): string {
  const lunes = Date.UTC(2024, 0, 1);
  return new Intl.DateTimeFormat(LOCALE[idioma], { weekday: "long", timeZone: "UTC" }).format(new Date(lunes + (weekday - 1) * 86_400_000));
}

/** «lunes de 16:00 a 17:00». */
export const describirTramo = (slot: Slot, t: T, idioma: Idioma) =>
  t("familia.tutorias.tramo", { dia: nombreDia(slot.weekday, idioma), inicio: slot.start, fin: slot.end });

/** «martes 16:00», in the server's time zone (the timetable's). */
export function proximaTutoria(nextOpen: string, timeZone: string, idioma: Idioma): string {
  const fecha = new Date(nextOpen);
  const opciones = { timeZone: zona(timeZone) } as const;
  const dia = new Intl.DateTimeFormat(LOCALE[idioma], { ...opciones, weekday: "long" }).format(fecha);
  const hora = new Intl.DateTimeFormat(LOCALE[idioma], { ...opciones, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(fecha);
  return `${dia} ${hora}`;
}

/**
 * The line about the timetable. With `openNow`, never `nextOpen`: while it is open it points
 * to the next week (contract of GET /api/tutorias/horario).
 */
export function estadoHorario(horario: OfficeHoursStatus, t: T, idioma: Idioma): { abierto: boolean; texto: string } {
  if (horario.openNow) return { abierto: true, texto: t("familia.tutorias.abierto") };
  if (!horario.nextOpen) return { abierto: false, texto: t("familia.tutorias.sinHorario") };
  return { abierto: false, texto: t("familia.tutorias.proxima", { cuando: proximaTutoria(horario.nextOpen, horario.timeZone, idioma) }) };
}

/** «28 nov., 16:05», for when a message was sent or answered. */
export function cuando(iso: string, idioma: Idioma, timeZone?: string): string {
  return new Intl.DateTimeFormat(LOCALE[idioma], {
    timeZone: timeZone ? zona(timeZone) : undefined,
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));
}

/** «hoy», «ayer» or «el martes 25 de noviembre»: the last day the student worked. */
export function ultimoDia(iso: string, ahora: Date, t: T, idioma: Idioma, timeZone?: string): string {
  const tz = timeZone ? zona(timeZone) : undefined;
  const dia = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  const fecha = new Date(iso);
  if (dia(fecha) === dia(ahora)) return t("familia.dias.hoy");
  if (dia(fecha) === dia(new Date(ahora.getTime() - 24 * 60 * 60 * 1000))) return t("familia.dias.ayer");
  const largo = new Intl.DateTimeFormat(LOCALE[idioma], { timeZone: tz, weekday: "long", day: "numeric", month: "long" }).format(fecha);
  return t("familia.dias.el", { fecha: largo.replace(",", "") });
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
