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
  deps.onRealOutput({ kind: "running" });
  deps.run().then(
    (result) => deps.onRealOutput({ kind: "ran", result }),
    () => deps.onRealOutput({ kind: "failed" }),
  );
  // No output: in predict neither the server, the Diagnosticador nor the Tutor use it.
  return deps.save({
    exerciseId: input.exerciseId,
    answer: input.prediction,
    output: "",
    passed: false, // the server decides
    timedOut: false,
  });
}
