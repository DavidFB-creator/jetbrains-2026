import { normalizeOutput, outputsMatch } from "@/lib/exercises/compare";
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

/** One line of the comparison: what the program printed and what was expected there. */
export type LineaComparada = {
  /** 1-based. */
  numero: number;
  /** `null`: the program printed fewer lines. */
  tuya: string | null;
  /** `null`: the program printed more lines than expected. */
  esperada: string | null;
  igual: boolean;
};

/** The comparison stops here: past this, the student does not need more lines to see the difference. */
export const MAX_LINEAS_COMPARADAS = 40;

/**
 * The output and the expected output side by side, line by line, so the
 * student sees where they start to differ. Same rules as «Comprobar»: trailing
 * spaces and the last line break do not count. It only shows the expected
 * output, which is already on screen: it gives nothing away.
 */
export function compararLineas(output: string, expected: string): LineaComparada[] {
  const split = (text: string) => {
    const normalized = normalizeOutput(text);
    return normalized === "" ? [] : normalized.split("\n");
  };
  const tuyas = split(output);
  const esperadas = split(expected);
  const total = Math.min(Math.max(tuyas.length, esperadas.length), MAX_LINEAS_COMPARADAS);
  return Array.from({ length: total }, (_, index) => {
    const tuya = tuyas[index] ?? null;
    const esperada = esperadas[index] ?? null;
    return { numero: index + 1, tuya, esperada, igual: tuya !== null && tuya === esperada };
  });
}
