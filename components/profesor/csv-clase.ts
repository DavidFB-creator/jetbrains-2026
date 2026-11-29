// «Descargar CSV» (#149): the class as a spreadsheet, built in the browser. Pure, no React.
// Format for Excel and LibreOffice in Spanish: «;» separator, UTF-8 with BOM (without it
// Excel shows broken accents), CRLF line ends, quotes only where needed.
import type { ClassMap } from "@/lib/clase/mapa";
import type { CellState } from "@/lib/types";
import type { Clave, T } from "@/lib/i18n/tipos";
import { tDe } from "@/lib/i18n/traducir";

export const CSV_SEPARATOR = ";";
const BOM = "﻿";

const ES = tDe("es");

/** The same names as the map, in lower case. */
const STATE_TEXT: Record<CellState, Clave> = {
  solved: "profesor.mapa.estado.solved",
  in_progress: "profesor.mapa.estado.in_progress",
  stuck: "profesor.mapa.estado.stuck",
  not_started: "profesor.mapa.estado.not_started",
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
  /** The teacher's language for the headers and the words (#273); Spanish by default. */
  t?: T;
};

/** The whole file, BOM included. One row per student, in the order of the names written. */
export function buildClassCsv({ map, errors, stuckWithoutHelp, nameOf, now, t = ES }: CsvInput): string {
  const needsSupport = new Set(map.needsSupport.map((s) => s.id));
  const cells = new Map(map.cells.map((c) => [`${c.studentId}\u0000${c.exerciseId}`, c]));
  const header = [
    t("profesor.csv.col.alumno"),
    t("profesor.csv.col.resueltos", { n: map.exercises.length }),
    ...map.exercises.flatMap((e, i) => [
      t("profesor.csv.col.estado", { n: i + 1, titulo: e.title }),
      t("profesor.csv.col.intentos", { n: i + 1, titulo: e.title }),
    ]),
    t("profesor.csv.col.error"),
    t("profesor.csv.col.apoyo"),
    t("profesor.csv.col.atascado"),
    t("profesor.csv.col.datos"),
  ];
  const students = [...map.students].sort((a, b) => nameOf(a).localeCompare(nameOf(b), "es", { numeric: true }));
  const rows = students.map((student) => {
    const own = map.exercises.map((e) => cells.get(`${student.id}\u0000${e.id}`));
    return [
      nameOf(student),
      own.filter((c) => c?.state === "solved").length,
      ...own.flatMap((c) => [t(STATE_TEXT[c?.state ?? "not_started"]).toLowerCase(), c?.attempts ?? 0]),
      errors.get(student.id) ?? "",
      t(needsSupport.has(student.id) ? "profesor.csv.si" : "profesor.csv.no"),
      t(stuckWithoutHelp.has(student.id) ? "profesor.csv.si" : "profesor.csv.no"),
      csvDate(now),
    ];
  });
  return BOM + [header, ...rows].map((row) => row.map(csvCell).join(CSV_SEPARATOR)).join("\r\n") + "\r\n";
}
