import { describe, expect, it } from "vitest";
import type { Misconception } from "@/lib/types";
import { buildExerciseView, type ExerciseAttempt, type ExerciseDiagnosis } from "./ejercicio";

const misconceptions: Misconception[] = [
  { id: "range_includes_end", name: "Cree que range(n) incluye n", description: "d", example: "e" },
  { id: "off_by_one", name: "Se pasa o se queda corto por uno", description: "d", example: "e" },
];
const students = ["ana", "bea", "carlos", "dani", "eva", "fer"].map((id) => ({
  id,
  name: id[0].toUpperCase() + id.slice(1),
}));
const now = new Date(Date.UTC(2026, 10, 28, 12));
let id = 0;
const at = (studentId: string, output: string, extra: Partial<ExerciseAttempt> = {}): ExerciseAttempt => ({
  id: ++id,
  studentId,
  answer: `code ${id}`,
  output,
  passed: false,
  timedOut: false,
  createdAt: new Date(now.getTime() - 60_000 + id),
  ...extra,
});
const countdown = {
  id: "cuenta-atras",
  title: "Cuenta atrás",
  type: "fix" as const,
  expectedOutput: "3\n2\n1\n¡Despegue!\n",
};

describe("buildExerciseView", () => {
  const attempts = [
    // Ana: wrong, then right (2 attempts to solve).
    at("ana", "3\n2\n¡Despegue!\n"),
    at("ana", "3\n2\n1\n¡Despegue!\n", { passed: true }),
    // Bea: right at once, saved with CRLF and trailing spaces: same output.
    at("bea", "3\r\n2\r\n1  \r\n¡Despegue!\r\n", { passed: true }),
    // Carlos and Dani: the same wrong output (their last answer).
    at("carlos", "3\n2\n¡Despegue!\n"),
    at("dani", "3\n2\n¡Despegue!"),
    // Eva: syntax errors with different messages: one group.
    at("eva", "SyntaxError en la línea 2: invalid syntax"),
    // Fer: did not start.
  ];
  const diagnoses: ExerciseDiagnosis[] = [
    { id: 1, studentId: "carlos", category: "off_by_one" },
    { id: 2, studentId: "carlos", category: "range_includes_end" }, // the latest one counts
    { id: 3, studentId: "dani", category: "range_includes_end" },
    { id: 4, studentId: "ana", category: "off_by_one" }, // Ana's last answer is correct: no diagnosis there
  ];
  const view = buildExerciseView({ exercise: countdown, students, attempts, diagnoses, misconceptions, now });

  it("cifras del ejercicio, con el mismo estado que el mapa", () => {
    expect(view.counts).toEqual({ solved: 2, in_progress: 3, stuck: 0, not_started: 1 });
    expect(view.meanAttemptsToSolve).toBe(1.5); // Ana 2, Bea 1
  });

  it("agrupa la última respuesta por lo que imprimió, de más a menos alumnos, con la correcta marcada", () => {
    expect(view.groups.map((g) => [g.kind, g.output, g.correct, g.students.map((s) => s.id)])).toEqual([
      ["output", "3\n2\n1\n¡Despegue!", true, ["ana", "bea"]],
      ["output", "3\n2\n¡Despegue!", false, ["carlos", "dani"]],
      ["error", "SyntaxError en la línea 2: invalid syntax", false, ["eva"]],
    ]);
  });

  it("cada grupo con un ejemplo de código (el más reciente) y el diagnóstico más frecuente", () => {
    const wrong = view.groups[1];
    expect(wrong.example).toBe("code 5"); // Dani's, the most recent of the group
    expect(wrong.diagnosis).toBe("Cree que range(n) incluye n");
    expect(view.groups[0].diagnosis).toBeNull();
    expect(view.groups[2].label).toBe("error de sintaxis");
  });

  it("tiempo agotado y salida vacía, en su grupo", () => {
    const v = buildExerciseView({
      exercise: countdown,
      students: students.slice(0, 2),
      attempts: [at("ana", "", { timedOut: true }), at("bea", "  \n")],
      diagnoses: [],
      misconceptions,
      now,
    });
    expect(v.groups.map((g) => [g.kind, g.label])).toEqual([
      ["timeout", "se pasó de tiempo"],
      ["empty", "no imprimió nada"],
    ]);
  });

  it("predecir: agrupa por la predicción y no da ejemplo de código", () => {
    const v = buildExerciseView({
      exercise: { id: "p", title: "Predecir", type: "predict", expectedOutput: "0\n1\n2\n" },
      students: students.slice(0, 3),
      attempts: [
        at("ana", "", { answer: "0\n1\n2\n", passed: true }),
        at("bea", "", { answer: "0\n1\n2\n3\n" }),
        at("carlos", "", { answer: "0\n1\n2\n3" }),
      ],
      diagnoses: [],
      misconceptions,
      now,
    });
    expect(v.groups.map((g) => [g.output, g.correct, g.students.length, g.example])).toEqual([
      ["0\n1\n2\n3", false, 2, null],
      ["0\n1\n2", true, 1, null],
    ]);
  });
});
