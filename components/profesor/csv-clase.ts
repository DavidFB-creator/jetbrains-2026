// «Descargar CSV» (#149): the class as a spreadsheet, built in the browser. Pure, no React.
// Format for Excel and LibreOffice in Spanish: «;» separator, UTF-8 with BOM (without it
// Excel shows broken accents), CRLF line ends, quotes only where needed.
import type { ClassMap } from "@/lib/clase/mapa";
import type { CellState } from "@/lib/types";

export const CSV_SEPARATOR = ";";
const BOM = "﻿";

const STATE_TEXT: Record<CellState, string> = {
  solved: "resuelto",
  in_progress: "trabajando",
  stuck: "atascado",
  not_started: "sin empezar",
};

/**
 * One cell. Quoted when it has the separator, quotes, line breaks or spaces at the
 * ends, with inner quotes doubled. A text that starts like a formula (= + - @) gets
 * a leading apostrophe, so a spreadsheet shows it instead of running it.
 */
export function csvCell(value: string | number): string {
  if (typeof value === "number") return String(value);
  const text = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[";\r\n]|^\s|\s$/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** AAAA-MM-DD HH:MM, in local time. */
export function csvDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** radar-clase-AAAA-MM-DD.csv */
export function csvFileName(date: Date): string {
  return `radar-clase-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.csv`;
}

export type CsvInput = {
  map: ClassMap;
  /** From the summary: each student's most repeated error. */
  errors: ReadonlyMap<string, string | null>;
  /** Students in «Atascados sin pedir ayuda». */
  stuckWithoutHelp: ReadonlySet<string>;
  /** The name to write: the real one, or the alias in projector mode if the teacher chose so. */
  nameOf: (student: { id: string; name: string }) => string;
  now: Date;
};

/** The whole file, BOM included. One row per student, in the order of the names written. */
export function buildClassCsv({ map, errors, stuckWithoutHelp, nameOf, now }: CsvInput): string {
  const needsSupport = new Set(map.needsSupport.map((s) => s.id));
  const cells = new Map(map.cells.map((c) => [`${c.studentId}\u0000${c.exerciseId}`, c]));
  const header = [
    "Alumno",
    `Resueltos (de ${map.exercises.length})`,
    ...map.exercises.flatMap((e, i) => [`Ej. ${i + 1} ${e.title}: estado`, `Ej. ${i + 1} ${e.title}: intentos`]),
    "Error más repetido",
    "Necesita apoyo",
    "Atascado sin pedir ayuda",
    "Datos de",
  ];
  const students = [...map.students].sort((a, b) => nameOf(a).localeCompare(nameOf(b), "es", { numeric: true }));
  const rows = students.map((student) => {
    const own = map.exercises.map((e) => cells.get(`${student.id}\u0000${e.id}`));
    return [
      nameOf(student),
      own.filter((c) => c?.state === "solved").length,
      ...own.flatMap((c) => [STATE_TEXT[c?.state ?? "not_started"], c?.attempts ?? 0]),
      errors.get(student.id) ?? "",
      needsSupport.has(student.id) ? "sí" : "no",
      stuckWithoutHelp.has(student.id) ? "sí" : "no",
      csvDate(now),
    ];
  });
  return BOM + [header, ...rows].map((row) => row.map(csvCell).join(CSV_SEPARATOR)).join("\r\n") + "\r\n";
}
