// Office hours (#198): when students and families may write to the teacher. Pure functions;
// the database part is in ./servidor.ts. Times are the server's local time.
import { z } from "zod";
import type { Idioma } from "@/lib/i18n/idiomas";
import type { Clave } from "@/lib/i18n/tipos";
import { tDe } from "@/lib/i18n/traducir";

export type Slot = { weekday: number; start: string; end: string };

/** What GET /api/tutorias/horario answers. */
export type OfficeHoursStatus = {
  slots: Slot[];
  openNow: boolean;
  /** When the next slot starts (after now), or null if there are no slots. */
  nextOpen: string | null;
  /** The server's time zone: the hours are in it. */
  timeZone: string;
};

export const MAX_SLOTS = 30;
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

const DAY = "profesor.api.horarioDia";
const START = "profesor.api.horarioInicio";
const END = "profesor.api.horarioFin";

export const slotSchema = z
  .object(
    {
      weekday: z.number({ error: DAY }).int(DAY).min(1, DAY).max(7, DAY),
      start: z.string({ error: START }).regex(HHMM, START),
      end: z.string({ error: END }).regex(HHMM, END),
    },
    { error: "profesor.api.horarioTramo" },
  )
  .refine((s) => s.start < s.end, "profesor.api.horarioOrden");

/** The whole timetable: valid slots that don't overlap (one that ends when another starts is fine). */
export const slotsSchema = z
  .array(slotSchema)
  .max(MAX_SLOTS, `Como mucho ${MAX_SLOTS} tramos.`)
  .refine((slots) => findOverlap(slots) === null, "profesor.api.horarioSolape");

/** Monday first, then by start time. */
export function sortSlots(slots: readonly Slot[]): Slot[] {
  return [...slots].sort((a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start));
}

/** Two slots of the same day that overlap, or null. */
export function findOverlap(slots: readonly Slot[]): [Slot, Slot] | null {
  const sorted = sortSlots(slots);
  for (let i = 1; i < sorted.length; i++) {
    const [a, b] = [sorted[i - 1], sorted[i]];
    if (a.weekday === b.weekday && b.start < a.end) return [a, b];
  }
  return null;
}

/** 1 = Monday … 7 = Sunday, in the server's time zone. */
export const weekdayOf = (date: Date) => date.getDay() || 7;
const hhmm = (date: Date) => `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;

export function isOpen(slots: readonly Slot[], now: Date): boolean {
  const day = weekdayOf(now);
  const time = hhmm(now);
  return slots.some((s) => s.weekday === day && s.start <= time && time < s.end);
}

/** When the next slot starts, strictly after now (within the next 7 days), or null with no slots. */
export function nextOpening(slots: readonly Slot[], now: Date): Date | null {
  const sorted = sortSlots(slots);
  for (let days = 0; days <= 7; days++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
    for (const slot of sorted.filter((s) => s.weekday === weekdayOf(day))) {
      const [h, m] = slot.start.split(":").map(Number);
      const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
      if (start > now) return start;
    }
  }
  return null;
}

export function serverTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "local";
}

export function officeHoursStatus(slots: readonly Slot[], now: Date): OfficeHoursStatus {
  const sorted = sortSlots(slots);
  return {
    slots: sorted,
    openNow: isOpen(sorted, now),
    nextOpen: nextOpening(sorted, now)?.toISOString() ?? null,
    timeZone: serverTimeZone(),
  };
}

const DAY_KEYS: readonly Clave[] = [
  "profesor.tutorias.dia.lunes",
  "profesor.tutorias.dia.martes",
  "profesor.tutorias.dia.miercoles",
  "profesor.tutorias.dia.jueves",
  "profesor.tutorias.dia.viernes",
  "profesor.tutorias.dia.sabado",
  "profesor.tutorias.dia.domingo",
];

/** «lunes de 16:00 a 17:00 y miércoles de 10:00 a 11:00», or that there are none yet (in `idioma`, #273). */
export function describeSlots(slots: readonly Slot[], idioma: Idioma = "es"): string {
  const t = tDe(idioma);
  if (slots.length === 0) return t("profesor.tutorias.ningunTramo");
  const parts = sortSlots(slots).map((s) => {
    const dia = t(DAY_KEYS[s.weekday - 1]);
    // English keeps the capital («Monday»); Catalan and Spanish write it in lower case.
    return t("profesor.tutorias.tramoDe", { dia: idioma === "en" ? dia : dia.toLowerCase(), inicio: s.start, fin: s.end });
  });
  return parts.length === 1 ? parts[0] : t("profesor.trabajo.y", { a: parts.slice(0, -1).join(", "), b: parts.at(-1)! });
}

/** The 409 when writing outside office hours. */
export const closedMessage = (slots: readonly Slot[], idioma: Idioma = "es") =>
  tDe(idioma)("profesor.tutorias.cerrado", { tramos: describeSlots(slots, idioma) });
