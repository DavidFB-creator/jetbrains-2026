import type { RunResult } from "@/lib/pyodide";
import type { AttemptBody, SaveResult } from "./intento";

/** The program's real output, shown next to a wrong prediction. */
export type RealOutput = { kind: "running" } | { kind: "ran"; result: RunResult } | { kind: "failed" };

type Deps = {
  /** Runs the exercise's program with Pyodide. */
  run: () => Promise<RunResult>;
  save: (body: AttemptBody) => Promise<SaveResult>;
  onRealOutput: (real: RealOutput) => void;
};

/**
 * «Comprobar» in predict. The server decides with the prediction alone, so the
 * attempt is saved without waiting for Pyodide: the verdict comes even if
 * Pyodide is still downloading or cannot load (plan B of the demo). The program
 * runs at the same time, only to show its real output if the prediction is wrong.
 */
export function checkPrediction(input: { exerciseId: string; prediction: string }, deps: Deps): Promise<SaveResult> {
  runForRealOutput(deps.run, deps.onRealOutput);
  // No output: in predict neither the server, the Diagnosticador nor the Tutor use it.
  return deps.save({
    exerciseId: input.exerciseId,
    answer: input.prediction,
    output: "",
    passed: false, // the server decides
    timedOut: false,
  });
}

/** Runs the program only to show its real output; it never decides anything. */
export function runForRealOutput(run: () => Promise<RunResult>, onRealOutput: (real: RealOutput) => void): void {
  onRealOutput({ kind: "running" });
  run().then(
    (result) => onRealOutput({ kind: "ran", result }),
    () => onRealOutput({ kind: "failed" }),
  );
}

const MAX_QUOTE = 200;

/** Lines in one row («0, 1, 2»), short enough for a chat message. */
function inline(text: string): string {
  const row = text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "")
    .join(", ");
  if (row === "") return "nada";
  return row.length > MAX_QUOTE ? `${row.slice(0, MAX_QUOTE)}…` : row;
}

/**
 * What the student is asked to send to the Tutor after a wrong prediction
 * (#77): what they expected and what the program printed. Editable in the chat.
 */
export function explanationMessage(prediction: string, real: RealOutput | null): string {
  const expected = `Yo esperaba «${inline(prediction)}»`;
  if (real?.kind !== "ran") return `${expected}, pero no es lo que imprime. ¿Por qué?`;
  const { result } = real;
  if (result.timedOut) return `${expected}, pero el programa no termina. ¿Por qué?`;
  if (result.error) return `${expected}, pero da un error. ¿Por qué?`;
  return `${expected} y sale «${inline(result.output)}». ¿Por qué?`;
}
