import { outputsMatch } from "@/lib/exercises/compare";
import { formatPythonError, type RunResult } from "@/lib/pyodide";

/** Longest `output` POST /api/intento accepts. */
export const MAX_ATTEMPT_OUTPUT = 20_000;

/** What a «Comprobar» produced, as the student sees it. */
export type Verdict =
  | { kind: "passed"; output: string }
  | { kind: "wrong"; output: string }
  | { kind: "error"; output: string; error: string }
  | { kind: "timeout" };

/** Passed only if the program ended without errors and printed the expected output. */
export function judge(result: RunResult, expectedOutput: string): Verdict {
  if (result.timedOut) return { kind: "timeout" };
  if (result.error) return { kind: "error", output: result.output, error: formatPythonError(result.error) };
  return outputsMatch(result.output, expectedOutput)
    ? { kind: "passed", output: result.output }
    : { kind: "wrong", output: result.output };
}

/** The `output` saved with the attempt: what was printed, plus the error line if there was one. */
export function attemptOutput(result: RunResult): string {
  const text = result.error ? `${result.output}${formatPythonError(result.error)}\n` : result.output;
  return text.slice(0, MAX_ATTEMPT_OUTPUT);
}
