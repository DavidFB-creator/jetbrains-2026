// Shared types. The first block is the contract in agents/FLUJO.md
// («Tipos compartidos»): do not change it without a `contract` PR.

export const MISCONCEPTION_IDS = [
  "range_includes_end",
  "range_starts_at_one",
  "off_by_one",
  "indentation_scope",
  "accumulator_reset",
  "assign_vs_compare",
] as const;

export type MisconceptionId = (typeof MISCONCEPTION_IDS)[number];

export const EXERCISE_TYPES = ["fix", "predict", "parsons"] as const;

export type ExerciseType = (typeof EXERCISE_TYPES)[number];

export type Diagnosis = {
  category: MisconceptionId | "other";
  confidence: number; // 0..1
  evidence: string; // one sentence quoting the code or what the student said
};

export const CELL_STATES = ["not_started", "in_progress", "stuck", "solved"] as const;

export type CellState = (typeof CELL_STATES)[number];

// Exercises (contract «Ejercicio: lib/exercises/data/<id>.json»).

type ExerciseBase = {
  id: string;
  title: string;
  statement: string;
  targetMisconception: MisconceptionId;
  code: string;
  expectedOutput: string;
  hints: [string, string, string]; // 1) a question, 2) where to look, 3) a similar example
  /** For the families (#200): what solving it shows the student understood, in plain words. Optional. */
  entendidoFamilia?: string;
};

/** Full exercise, server only: it has the solution and the hints. */
export type Exercise =
  | (ExerciseBase & { type: "fix"; solution: string })
  | (ExerciseBase & { type: "predict" })
  | (ExerciseBase & { type: "parsons" });

/** What the client receives (`toPublic`): never `solution`, `hints` or `targetMisconception`. */
export type PublicExercise =
  | { id: string; type: "fix"; title: string; statement: string; code: string; expectedOutput: string }
  | { id: string; type: "predict"; title: string; statement: string; code: string }
  | { id: string; type: "parsons"; title: string; statement: string; lines: string[]; expectedOutput: string };

/** Entry of lib/exercises/data/errores.json (the closed list in PLAN.md, section 7). */
export type Misconception = {
  id: MisconceptionId;
  name: string; // readable text the teacher sees
  description: string;
  example: string;
  /** For the families (#198): the general topic, never the error itself («bucles con range»). Optional. */
  temaFamilia?: string;
  /** For the families (#198): something to try at home. Optional. */
  consejoFamilia?: string;
};

export type ExplanationStyle = "analogia" | "dibujo" | "ejemplo";

export type ExplanationOption = { style: ExplanationStyle; text: string };
