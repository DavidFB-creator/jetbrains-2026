import { describe, expect, it } from "vitest";
import { parseExercise } from "@/lib/exercises";
import { predictRaw } from "@/lib/exercises/test-fixtures";
import { buildPrompt } from "./diagnosticador";
import { contarLineas, literal, salida } from "./literal";
import { buildTutorMessages } from "./tutor-prompt";

// #269: the first version of the dog exercise printed «"guau" * 0» first: an empty first line.
const SALIDA = "\nguau\nguauguau\n\n"; // starts and ends with a blank line
const SALIDA_EN_EL_PROMPT = '<salida_esperada lineas="4">\n«»\n«guau»\n«guauguau»\n«»\n</salida_esperada>';

describe("literal y salida", () => {
  it("cuentan las líneas, también las vacías del principio y del final", () => {
    expect(contarLineas("")).toBe(0);
    expect(contarLineas("guau\n")).toBe(1);
    expect(contarLineas("guau")).toBe(1);
    expect(contarLineas(SALIDA)).toBe(4);
  });

  it("literal deja el código tal cual entre sus etiquetas, cada una en su línea", () => {
    expect(literal("codigo_del_alumno", "for i in range(3):\n    print(i)\n")).toBe(
      '<codigo_del_alumno lineas="2">\nfor i in range(3):\n    print(i)\n</codigo_del_alumno>',
    );
    expect(literal("codigo_del_alumno", "a\r\nb")).toBe('<codigo_del_alumno lineas="2">\na\nb\n</codigo_del_alumno>');
  });

  it("salida pone cada línea entre « y », sin los espacios del final, como «Comprobar»: la vacía se ve", () => {
    expect(salida("salida_esperada", SALIDA)).toBe(SALIDA_EN_EL_PROMPT);
    expect(salida("salida_del_alumno", "0 \n  guau \n")).toBe('<salida_del_alumno lineas="2">\n«0»\n«  guau»\n</salida_del_alumno>');
  });

  it("lo vacío queda vacío, y lo recortado lo dice fuera del texto", () => {
    expect(salida("salida_del_alumno", "")).toBe('<salida_del_alumno lineas="0"></salida_del_alumno>');
    expect(literal("codigo_del_alumno", "")).toBe('<codigo_del_alumno lineas="0"></codigo_del_alumno>');
    expect(salida("salida_del_alumno", "1\n2\n3\n", 4)).toBe('<salida_del_alumno lineas="2" recortado="sí">\n«1»\n«2»\n</salida_del_alumno>');
  });
});

describe("buildPrompt del Diagnosticador", () => {
  const exercise = parseExercise({ ...predictRaw, code: 'for i in range(3):\n    print("guau" * i)\n', expectedOutput: SALIDA });
  const prompt = buildPrompt({
    exercise,
    answer: SALIDA,
    output: "",
    timedOut: false,
    conversation: [],
    misconceptions: [],
    previous: [],
  });

  it("conserva la línea vacía del principio y la del final, dentro del delimitador", () => {
    expect(prompt).toContain(`## Salida esperada\n${SALIDA_EN_EL_PROMPT}`);
    expect(prompt).toContain('## Predicción del alumno\n<prediccion_del_alumno lineas="4">\n«»\n«guau»\n«guauguau»\n«»\n</prediccion_del_alumno>');
  });

  it("delimita también el código del ejercicio", () => {
    expect(prompt).toContain('<codigo_del_ejercicio lineas="2">\nfor i in range(3):\n    print("guau" * i)\n</codigo_del_ejercicio>');
  });
});

describe("prompt del Tutor", () => {
  it("delimita la salida y el intento del alumno igual que el Diagnosticador, sin la solución", () => {
    const solution = 'for i in range(3):\n    print("guau" * i)\n';
    const fix = parseExercise({
      id: "perro",
      type: "fix",
      title: "El perro",
      statement: "Arréglalo.",
      targetMisconception: "range_starts_at_one",
      code: 'for i in range(1, 3):\n    print("guau" * i)\n',
      solution,
      expectedOutput: SALIDA,
      hints: ["a", "b", "c"],
    });
    const text = buildTutorMessages({
      exercise: fix,
      hintLevel: 1,
      diagnosis: null,
      misconceptionName: null,
      lastAttempt: { answer: fix.code, output: "guau\nguauguau\n", passed: false },
      conversation: [],
    })
      .map((m) => m.content)
      .join("\n");
    expect(text).toContain(`Salida esperada:\n${SALIDA_EN_EL_PROMPT}`);
    expect(text).toContain('Lo que imprimió:\n<salida_del_alumno lineas="2">\n«guau»\n«guauguau»\n</salida_del_alumno>');
    expect(text).not.toContain(solution);
  });
});
