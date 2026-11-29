import "server-only";
import path from "node:path";
import { revealsSolution } from "@/lib/ai/tutor-filtro";
import { getExercises, IDIOMA_POR_DEFECTO, parseExercise, toPublic, type Idioma } from "@/lib/exercises";
import { normalizeOutput, outputsMatch } from "@/lib/exercises/compare";
import { runPython } from "@/lib/seed/python";
import { EXERCISE_TYPES, type Exercise, type ExerciseType, type MisconceptionId } from "@/lib/types";

/**
 * The bank of extra exercises (#261): reviewed by hand, same format as the class ones. It is
 * not the class list: EXERCISES_DIR (lib/exercises/data) does not include it, so it does not show
 * up in /alumno or in the teacher's map.
 */
export const BANCO_DIR = path.join(process.cwd(), "lib", "exercises", "banco");

/** Where `npm run banco:generar` leaves the drafts that pass (git-ignored), to be reviewed by hand. */
export const BORRADORES_DIR = path.join(BANCO_DIR, "borradores");

/** Every exercise of the bank in `idioma`, validated like the class ones (same loader, same schema). */
export function getBanco(idioma: Idioma = IDIOMA_POR_DEFECTO, dir: string = BANCO_DIR): Promise<Exercise[]> {
  return getExercises(idioma, dir);
}

/** The bank's exercises for one typical error. */
export async function bancoPorError(
  misconception: MisconceptionId,
  idioma: Idioma = IDIOMA_POR_DEFECTO,
  dir: string = BANCO_DIR,
): Promise<Exercise[]> {
  return (await getBanco(idioma, dir)).filter((exercise) => exercise.targetMisconception === misconception);
}

/** Runs Python and returns stdout + errors. `runPython` in the bank; a fake in the unit tests. */
export type Ejecutar = (code: string) => string;

export type Validacion = { ok: true; exercise: Exercise } | { ok: false; motivos: string[] };

const MIN_LINEAS = 3;
const MAX_LINEAS = 6;

/** Beginner Python only (for, range, if, print, a variable): nothing that the class has not seen. */
const PROHIBIDO: [RegExp, string][] = [
  [/^\s*(import|from)\s/m, "import"],
  [/\bdef\s/, "def"],
  [/\blambda\b/, "lambda"],
  [/\bclass\s/, "class"],
  [/\bwhile\b/, "while"],
  [/\binput\s*\(/, "input()"],
  [/\b(open|eval|exec)\s*\(/, "open/eval/exec"],
  [/\[[^\]\n]*\bfor\b[^\]\n]*\]/, "listas por comprensión"],
];

function lineas(code: string): string[] {
  return code.split("\n").filter((line) => line.trim().length > 0);
}

/** The first lines of an output, on one line, to say what a program prints. */
function resumen(output: string): string {
  const text = normalizeOutput(output);
  if (!text) return "nada";
  const lines = text.split("\n");
  return `«${lines.slice(0, 4).join(" ⏎ ")}${lines.length > 4 ? " ⏎ …" : ""}»`;
}

/** «Imprime del 1 al N» in disguise: three or more integers in a row, going up or down by one. */
function soloNumerosSeguidos(output: string): boolean {
  const lines = normalizeOutput(output).split("\n").map((line) => line.trim());
  if (lines.length < 3 || !lines.every((line) => /^-?\d+$/.test(line))) return false;
  const numbers = lines.map(Number);
  const step = numbers[1] - numbers[0];
  return Math.abs(step) === 1 && numbers.every((n, i) => i === 0 || n - numbers[i - 1] === step);
}

const esError = (output: string) => /Traceback|Error:/.test(output);

/**
 * Checks a draft (or a reto of the bank) without trusting whoever wrote it, by running it:
 * - it passes `exerciseSchema`;
 * - fix: the buggy code does NOT print the expected output, and the solution does;
 * - parsons: the right order prints it, and the shuffled lines the student gets do not;
 * - predict: `expectedOutput` is what the code really prints;
 * - no hint gives the solution away (the Tutor's own filter, `revealsSolution`);
 * - 3–6 lines of beginner Python, and an output that is not just «1, 2, 3…».
 * Returns every reason it fails, in Spanish, so the generator can report them.
 */
export function validarReto(raw: unknown, ejecutar: Ejecutar = runPython): Validacion {
  let exercise: Exercise;
  try {
    exercise = parseExercise(raw, "El borrador");
  } catch (error) {
    const detail = (error as Error).message.split("\n").slice(1).join(" ").replace(/\s+/g, " ").trim();
    return { ok: false, motivos: [`No pasa exerciseSchema: ${detail}`] };
  }

  const motivos: string[] = [];
  const programas: [string, string][] = [["El código", exercise.code]];
  if (exercise.type === "fix") programas.push(["La solución", exercise.solution]);
  for (const [nombre, code] of programas) {
    const n = lineas(code).length;
    if (n < MIN_LINEAS || n > MAX_LINEAS) motivos.push(`${nombre} tiene ${n} líneas; tienen que ser de ${MIN_LINEAS} a ${MAX_LINEAS}.`);
    for (const [pattern, what] of PROHIBIDO) {
      if (pattern.test(code)) motivos.push(`${nombre} usa ${what}, que no es Python de iniciación.`);
    }
  }

  const expected = exercise.expectedOutput;
  if (esError(expected)) motivos.push("La salida esperada es un error de Python.");
  if (soloNumerosSeguidos(expected)) motivos.push("La salida es solo una lista de números seguidos («imprime del 1 al N»).");

  const output = ejecutar(exercise.code);
  switch (exercise.type) {
    case "fix": {
      if (outputsMatch(output, expected)) motivos.push("El código con el error ya da la salida esperada: no hay nada que arreglar.");
      const fixed = ejecutar(exercise.solution);
      if (!outputsMatch(fixed, expected)) motivos.push(`La solución no da la salida esperada: imprime ${resumen(fixed)}.`);
      break;
    }
    case "parsons": {
      if (!outputsMatch(output, expected)) motivos.push(`El orden correcto no da la salida esperada: imprime ${resumen(output)}.`);
      const shown = toPublic(exercise);
      if (shown.type === "parsons" && outputsMatch(ejecutar(shown.lines.join("\n")), expected)) {
        motivos.push("Las líneas desordenadas y sin sangría ya dan la salida: no hay nada que ordenar.");
      }
      break;
    }
    case "predict":
      if (!outputsMatch(output, expected)) motivos.push(`expectedOutput no es lo que imprime de verdad: imprime ${resumen(output)}.`);
      break;
  }

  exercise.hints.forEach((hint, i) => {
    if (revealsSolution(hint, exercise)) motivos.push(`La pista ${i + 1} da la solución.`);
  });

  return motivos.length > 0 ? { ok: false, motivos } : { ok: true, exercise };
}

/** What the model returns for each draft (every field present: structured outputs need it). */
export type BorradorModelo = {
  id: string;
  type: ExerciseType;
  title: string;
  statement: string;
  code: string;
  solution: string;
  expectedOutput: string;
  hints: string[];
  entendidoFamilia: string;
};

/** «El tren de la bruja» → «el-tren-de-la-bruja». */
export function aKebab(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

const conSalto = (text: string) => `${text.replace(/\r\n?/g, "\n").trimEnd()}\n`;

/**
 * A draft as an exercise of the bank: the typical error is the one asked for (the model does not
 * choose it), the id is kebab-case and not taken, `solution` only in fix, and every program and
 * output ends with one «\n», like the class files.
 */
export function normalizarBorrador(draft: BorradorModelo, error: MisconceptionId, ocupados: Set<string>): Record<string, unknown> {
  const base = aKebab(draft.id) || aKebab(draft.title) || "reto";
  let id = base;
  for (let n = 2; ocupados.has(id); n++) id = `${base}-${n}`;
  ocupados.add(id);
  const type = (EXERCISE_TYPES as readonly string[]).includes(draft.type) ? draft.type : "fix";
  return {
    id,
    type,
    title: draft.title.trim(),
    statement: draft.statement.trim(),
    targetMisconception: error,
    code: conSalto(draft.code),
    ...(type === "fix" ? { solution: conSalto(draft.solution) } : {}),
    expectedOutput: conSalto(draft.expectedOutput),
    hints: draft.hints.map((hint) => hint.trim()),
    ...(draft.entendidoFamilia.trim() ? { entendidoFamilia: draft.entendidoFamilia.trim() } : {}),
  };
}
