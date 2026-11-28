// One exercise seen across the class (#154): the last answer of each student,
// grouped by what it printed. Pure: no database and no code is ever run here,
// it only reads the output the student's browser already saved with each attempt.
import { normalizeOutput } from "@/lib/exercises/compare";
import type { CellState, Misconception } from "@/lib/types";
import { cellState, type MapStudent } from "./mapa";

export type ExerciseAttempt = {
  id: number; // grows with time
  studentId: string;
  answer: string; // code (fix, parsons) or the prediction (predict)
  output: string; // what it printed; a Python error is appended as its last line
  passed: boolean;
  timedOut: boolean;
  createdAt: Date;
};
export type ExerciseDiagnosis = { id: number; studentId: string; category: string };

export type OutputGroupKind = "output" | "error" | "timeout" | "empty";

export type OutputGroup = {
  key: string;
  kind: OutputGroupKind;
  /** What they printed (kind "output"); for an error, the error line. Null for a timeout or nothing printed. */
  output: string | null;
  /** Short words for the group: «error de sintaxis», «se pasó de tiempo»… Null for a plain output. */
  label: string | null;
  correct: boolean;
  students: MapStudent[];
  /** The code of the most recent answer in the group (fix, parsons). Null for predictions: the output is the answer. */
  example: string | null;
  /** The most frequent diagnosis among them, by readable name. */
  diagnosis: string | null;
};

export type ExerciseView = {
  exercise: { id: string; title: string; type: "fix" | "predict" | "parsons" };
  counts: Record<CellState, number>;
  /** Average attempts up to the first one that passed, among those who solved it. Null if nobody did. */
  meanAttemptsToSolve: number | null;
  groups: OutputGroup[];
};

// The last line of an output with an error: «NameError en la línea 3: …» (lib/pyodide/errors.ts).
const ERROR_LINE = /^([A-Z]\w*(?:Error|Exception))(?: en la línea \d+)?(?::.*)?$/;
const ERROR_LABEL: Record<string, string> = {
  SyntaxError: "error de sintaxis",
  IndentationError: "error de sangría",
  NameError: "usa un nombre que no existe",
  TypeError: "error de tipos",
};

function classify(
  attempt: ExerciseAttempt,
  predict: boolean,
): { key: string; kind: OutputGroupKind; output: string | null; label: string | null } {
  if (attempt.timedOut) return { key: "timeout", kind: "timeout", output: null, label: "se pasó de tiempo" };
  const text = normalizeOutput(predict ? attempt.answer : attempt.output);
  if (!text) return { key: "empty", kind: "empty", output: null, label: "no imprimió nada" };
  const last = text.split("\n").pop() ?? "";
  const error = predict ? null : ERROR_LINE.exec(last);
  if (error) {
    const type = error[1];
    return { key: `error:${type}`, kind: "error", output: last, label: ERROR_LABEL[type] ?? `error (${type})` };
  }
  return { key: `output:${text}`, kind: "output", output: text, label: null };
}

export function buildExerciseView(input: {
  exercise: { id: string; title: string; type: "fix" | "predict" | "parsons"; expectedOutput: string };
  students: readonly MapStudent[];
  attempts: readonly ExerciseAttempt[];
  diagnoses: readonly ExerciseDiagnosis[];
  misconceptions: readonly Misconception[];
  now: Date;
}): ExerciseView {
  const { exercise } = input;
  const predict = exercise.type === "predict";
  const expected = normalizeOutput(exercise.expectedOutput);
  const nameOf = (category: string) =>
    input.misconceptions.find((m) => m.id === category)?.name ?? "Otro error (fuera de la lista)";

  const byStudent = new Map<string, ExerciseAttempt[]>();
  for (const a of input.attempts) byStudent.set(a.studentId, [...(byStudent.get(a.studentId) ?? []), a]);
  const latestDiagnosis = new Map<string, ExerciseDiagnosis>();
  for (const d of input.diagnoses) {
    const previous = latestDiagnosis.get(d.studentId);
    if (!previous || d.id > previous.id) latestDiagnosis.set(d.studentId, d);
  }

  const counts: Record<CellState, number> = { solved: 0, in_progress: 0, stuck: 0, not_started: 0 };
  const toSolve: number[] = [];
  const groups = new Map<string, OutputGroup & { latest: number; categories: Map<string, number> }>();

  for (const student of input.students) {
    const own = (byStudent.get(student.id) ?? []).sort((a, b) => a.id - b.id);
    // The same state as the map cell of this student and exercise.
    counts[
      cellState(
        own.map((a) => ({ ...a, exerciseId: exercise.id })),
        input.now,
      )
    ]++;
    const firstPass = own.findIndex((a) => a.passed);
    if (firstPass !== -1) toSolve.push(firstPass + 1);

    const last = own.at(-1);
    if (!last) continue;
    const kind = classify(last, predict);
    const group = groups.get(kind.key) ?? {
      ...kind,
      correct: kind.kind === "output" && kind.output === expected,
      students: [],
      example: null,
      diagnosis: null,
      latest: -1,
      categories: new Map<string, number>(),
    };
    group.students.push(student);
    if (last.id > group.latest) {
      group.latest = last.id;
      group.example = predict ? null : last.answer;
    }
    const diagnosis = latestDiagnosis.get(student.id);
    if (diagnosis && !group.correct)
      group.categories.set(diagnosis.category, (group.categories.get(diagnosis.category) ?? 0) + 1);
    groups.set(kind.key, group);
  }

  const result: OutputGroup[] = [...groups.values()].map((group) => {
    const top = [...group.categories].sort(([, a], [, b]) => b - a)[0];
    return {
      key: group.key,
      kind: group.kind,
      output: group.output,
      label: group.label,
      correct: group.correct,
      example: group.example,
      students: [...group.students].sort((a, b) => a.name.localeCompare(b.name, "es")),
      diagnosis: top ? nameOf(top[0]) : null,
    };
  });
  // Most students first; on a tie, the correct output first.
  result.sort((a, b) => b.students.length - a.students.length || Number(b.correct) - Number(a.correct));

  return {
    exercise: { id: exercise.id, title: exercise.title, type: exercise.type },
    counts,
    meanAttemptsToSolve: toSolve.length
      ? Math.round((toSolve.reduce((s, n) => s + n, 0) / toSolve.length) * 10) / 10
      : null,
    groups: result,
  };
}
