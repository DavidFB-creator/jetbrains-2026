// Pure logic of «Ordena las líneas» (parsons): order, indentation and the program they make.

export const INDENT = "    ";
export const MAX_INDENT_LEVEL = 4;

export type ParsonsLine = {
  /** Stable key: the line's position in the shuffled list the student received. */
  id: number;
  text: string;
  indent: number;
};

/** The lines as the student receives them: shuffled and unindented. */
export function initialLines(lines: readonly string[]): ParsonsLine[] {
  return lines.map((text, id) => ({ id, text, indent: 0 }));
}

/** Moves the line at `from` to position `to`. Out-of-range moves leave the list as it is. */
export function moveLine(lines: readonly ParsonsLine[], from: number, to: number): ParsonsLine[] {
  if (from === to || from < 0 || to < 0 || from >= lines.length || to >= lines.length) return [...lines];
  const result = [...lines];
  const [line] = result.splice(from, 1);
  result.splice(to, 0, line);
  return result;
}

/** Adds (`delta` > 0) or removes indentation levels, between 0 and MAX_INDENT_LEVEL. */
export function changeIndent(lines: readonly ParsonsLine[], index: number, delta: number): ParsonsLine[] {
  return lines.map((line, i) =>
    i === index ? { ...line, indent: Math.min(MAX_INDENT_LEVEL, Math.max(0, line.indent + delta)) } : line,
  );
}

/** The Python program the current order and indentation make. */
export function buildProgram(lines: readonly ParsonsLine[]): string {
  return lines.map((line) => INDENT.repeat(line.indent) + line.text).join("\n") + "\n";
}

/**
 * The line that opens the block the line at `index` is in: the nearest line above with one level
 * less, if it ends with «:» (for, while, if…). Null for unindented lines, or when the line above
 * does not open a block. Only to say it in words (#291): the check does not use it.
 */
export function blockOf(lines: readonly ParsonsLine[], index: number): ParsonsLine | null {
  const line = lines[index];
  if (!line || line.indent === 0) return null;
  for (let i = index - 1; i >= 0; i--) {
    if (lines[i].indent < line.indent) {
      return lines[i].indent === line.indent - 1 && lines[i].text.trimEnd().endsWith(":") ? lines[i] : null;
    }
  }
  return null;
}
