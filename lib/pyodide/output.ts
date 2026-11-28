/**
 * Normalises program output before comparing it: Windows line endings become
 * "\n" and trailing spaces are ignored, both at the end of each line and at
 * the end of the whole output.
 */
export function normalizeOutput(output: string): string {
  return output
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .trimEnd();
}

export function outputsMatch(actual: string, expected: string): boolean {
  return normalizeOutput(actual) === normalizeOutput(expected);
}
