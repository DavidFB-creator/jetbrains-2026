// Deterministic last line of defence for the Tutor: whatever the model says,
// a reply that gives away the answer never reaches the student.
import type { Exercise } from "@/lib/types";

/** Lower case, no spaces, no Markdown backticks: «for i in range(1, 6):» → «foriinrange(1,6):». */
function compact(text: string): string {
  return text.replace(/`/g, "").replace(/\s+/g, "").toLowerCase();
}

function codeLines(code: string): string[] {
  return code
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

const TOKEN = /\w+|==|!=|<=|>=|\*\*|\/\/|[^\s\w]/g;

/**
 * The part of a fixed line that differs from the buggy one, with one token of
 * context on each side. For «range(1, 5)» → «range(1, 6)» it is «, 6 )».
 */
function changedFragment(buggy: string, fixed: string): string | null {
  const a = buggy.match(TOKEN) ?? [];
  const b = fixed.match(TOKEN) ?? [];
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  const fragment = b.slice(Math.max(0, start - 1), Math.min(b.length, endB + 1));
  return fragment.length >= 2 ? compact(fragment.join("")) : null;
}

/** fix: a line of the solution that is not in the buggy code, or the exact change it makes. */
function revealsFix(reply: string, code: string, solution: string): boolean {
  const said = compact(reply);
  const buggy = codeLines(code);
  const fixed = codeLines(solution);
  const buggySet = new Set(buggy.map(compact));

  for (const [index, line] of fixed.entries()) {
    if (buggySet.has(compact(line))) continue;
    if (said.includes(compact(line))) return true;
    // Same shape (one line changed in place): also block the changed fragment.
    if (buggy.length === fixed.length) {
      const fragment = changedFragment(buggy[index], line);
      if (fragment && said.includes(fragment)) return true;
    }
  }

  // Fixes that move a line: two solution lines together that are not together in the bug.
  const buggyPairs = new Set(buggy.slice(1).map((line, i) => compact(buggy[i]) + compact(line)));
  return fixed.slice(1).some((line, i) => {
    const pair = compact(fixed[i]) + compact(line);
    return !buggyPairs.has(pair) && said.includes(pair);
  });
}

/** parsons: two or more lines of the program in the right order. */
function revealsOrder(reply: string, code: string): boolean {
  const said = compact(reply);
  const lines = codeLines(code).map(compact);
  return lines.some((line, i) => i + 1 < lines.length && said.includes(line + lines[i + 1]));
}

// Words that join the values of an output in a sentence: «0, 1 y 2», «hola y luego adiós», and the
// same in Catalan and English (#277): «0, 1 i 2», «hola i després adéu», «hello and then goodbye».
const CONNECTORS = new Set([
  // castellano
  "y", "e", "luego", "despues", "después", "entonces",
  // català
  "i", "després", "despres", "llavors", "aleshores", "finalment",
  // English
  "and", "then", "after", "afterwards", "next", "finally",
]);

/** Word tokens in lower case (letters with accents and digits), without connectors. */
function wordTokens(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}\p{N}_]+/gu) ?? []).filter((token) => !CONNECTORS.has(token));
}

/**
 * predict: the tokens of the expected output, in order and together, anywhere
 * in the reply. Lines, spaces, commas and connectors do not matter: «Imprime
 * 0, 1 y 2» gives away «0\n1\n2» as much as the three lines do.
 */
function revealsOutput(reply: string, expectedOutput: string): boolean {
  const expected = wordTokens(expectedOutput);
  if (expected.length === 0) return false;
  const said = wordTokens(reply);
  for (let start = 0; start + expected.length <= said.length; start++) {
    if (expected.every((token, i) => said[start + i] === token)) return true;
  }
  return false;
}

/** True if the reply gives away the answer to `exercise`, so it must be replaced. */
export function revealsSolution(reply: string, exercise: Exercise): boolean {
  switch (exercise.type) {
    case "fix":
      return revealsFix(reply, exercise.code, exercise.solution);
    case "parsons":
      return revealsOrder(reply, exercise.code);
    case "predict":
      return revealsOutput(reply, exercise.expectedOutput);
  }
}
