// Pure and safe for the client: the alumno screen uses it to check Pyodide
// output (fix, parsons) and the server uses it for predictions (predict).

/** Normalizes line endings and drops trailing whitespace on every line and at the end. */
export function normalizeOutput(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .trimEnd();
}

/** «Comprobar»: the output matches the expected one, ignoring trailing whitespace. */
export function outputsMatch(actual: string, expected: string): boolean {
  return normalizeOutput(actual) === normalizeOutput(expected);
}
