import { STUDENT_FILENAME, type PythonErrorInfo } from "./protocol";

// Frames of the student's program. "<exec>" is Pyodide's default file name.
const FRAME_LINE = new RegExp(`File "(?:${STUDENT_FILENAME}|<exec>)", line (\\d+)`);
const EXCEPTION_LINE = /^([A-Za-z_][\w.]*)(?::\s?(.*))?$/;

/**
 * Turns a Python traceback into the error type, the line of the student's
 * program and the message. Pyodide frames are skipped: only lines from the
 * student's file count, and the innermost one wins.
 */
export function parsePythonError(traceback: string, fallbackType = "Error"): PythonErrorInfo {
  const lines = traceback.replace(/\r\n?/g, "\n").split("\n");

  let line: number | null = null;
  for (const text of lines) {
    const frame = FRAME_LINE.exec(text);
    if (frame) line = Number(frame[1]);
  }

  const last = [...lines].reverse().find((text) => text.trim() !== "")?.trim() ?? "";
  const exception = EXCEPTION_LINE.exec(last);
  if (exception) {
    return { type: exception[1].split(".").pop() ?? exception[1], line, message: exception[2] ?? "" };
  }
  return { type: fallbackType, line, message: last };
}

/** One line in Spanish for the student, e.g. "NameError en la línea 3: name 'x' is not defined". */
export function formatPythonError(error: PythonErrorInfo): string {
  const where = error.line === null ? error.type : `${error.type} en la línea ${error.line}`;
  return error.message ? `${where}: ${error.message}` : where;
}
