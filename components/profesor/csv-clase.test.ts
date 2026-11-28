import { describe, expect, it } from "vitest";
import { buildClassMap } from "@/lib/clase/mapa";
import { buildClassCsv, csvCell, csvDate, csvFileName } from "./csv-clase";

describe("csvCell", () => {
  it("sin nada especial, tal cual (tildes incluidas)", () => {
    expect(csvCell("Lucía Martín")).toBe("Lucía Martín");
    expect(csvCell(3)).toBe("3");
  });
  it("con ; o comillas o saltos, entre comillas y con las comillas dobladas", () => {
    expect(csvCell("Pérez; Ana")).toBe('"Pérez; Ana"');
    expect(csvCell('Ana "la rápida"')).toBe('"Ana ""la rápida"""');
    expect(csvCell("línea 1\nlínea 2")).toBe('"línea 1\nlínea 2"');
    expect(csvCell(" Ana")).toBe('" Ana"');
  });
  it("un texto que parece fórmula no se ejecuta en la hoja", () => {
    expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
    expect(csvCell("-Ana")).toBe("'-Ana");
  });
});

describe("fechas y nombre del archivo", () => {
  const date = new Date(2026, 10, 28, 9, 5); // local time
  it("AAAA-MM-DD HH:MM y radar-clase-AAAA-MM-DD.csv", () => {
    expect(csvDate(date)).toBe("2026-11-28 09:05");
    expect(csvFileName(date)).toBe("radar-clase-2026-11-28.csv");
  });
});

describe("buildClassCsv", () => {
  const now = new Date(2026, 10, 28, 19, 30);
  const students = [
    { id: "z", name: "Zoe" },
    { id: "l", name: "Lucía; la de 2.º" },
    { id: "a", name: 'Álvaro "Alvarito"' },
  ];
  const exercises = [
    { id: "e1", title: "Contar hasta 5" },
    { id: "e2", title: "Sumar" },
  ];
  const at = (m: number) => new Date(now.getTime() - m * 60_000);
  const map = buildClassMap({
    students,
    exercises,
    now,
    attempts: [
      { studentId: "z", exerciseId: "e1", passed: true, createdAt: at(10) },
      ...[3, 2, 1].map((m) => ({ studentId: "l", exerciseId: "e1", passed: false, createdAt: at(m) })),
      ...[3, 2, 1].map((m) => ({ studentId: "l", exerciseId: "e2", passed: false, createdAt: at(m) })),
      { studentId: "a", exerciseId: "e2", passed: false, createdAt: at(1) },
    ],
  });
  const csv = buildClassCsv({
    map,
    errors: new Map([["l", "Cree que range(n) incluye n"]]),
    stuckWithoutHelp: new Set(["l"]),
    nameOf: (s) => s.name,
    now,
  });
  const lines = csv.slice(1).split("\r\n");

  it("empieza por el BOM, separa con ; y acaba cada línea con CRLF", () => {
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv.endsWith("\r\n")).toBe(true);
    expect(lines).toHaveLength(5); // header + 3 students + the empty string after the last CRLF
  });

  it("cabecera con un estado y unos intentos por ejercicio", () => {
    expect(lines[0]).toBe(
      "Alumno;Resueltos (de 2);Ej. 1 Contar hasta 5: estado;Ej. 1 Contar hasta 5: intentos;Ej. 2 Sumar: estado;Ej. 2 Sumar: intentos;Error más repetido;Necesita apoyo;Atascado sin pedir ayuda;Datos de",
    );
  });

  it("una fila por alumno, en orden alfabético, con ; y comillas bien escapados", () => {
    expect(lines.slice(1, 4)).toEqual([
      '"Álvaro ""Alvarito""";0;sin empezar;0;trabajando;1;;no;no;2026-11-28 19:30',
      '"Lucía; la de 2.º";0;atascado;3;atascado;3;Cree que range(n) incluye n;sí;sí;2026-11-28 19:30',
      "Zoe;1;resuelto;1;sin empezar;0;;no;no;2026-11-28 19:30",
    ]);
  });

  it("con alias (modo proyector), el nombre real no aparece en ninguna parte", () => {
    const alias: Record<string, string> = { z: "Alumno 3", l: "Alumno 1", a: "Alumno 2" };
    const hidden = buildClassCsv({
      map,
      errors: new Map(),
      stuckWithoutHelp: new Set(),
      nameOf: (s) => alias[s.id],
      now,
    });
    expect(hidden).not.toMatch(/Zoe|Lucía|Álvaro/);
    expect(
      hidden
        .slice(1)
        .split("\r\n")
        .slice(1, 4)
        .map((l) => l.split(";")[0]),
    ).toEqual(["Alumno 1", "Alumno 2", "Alumno 3"]);
  });
});
