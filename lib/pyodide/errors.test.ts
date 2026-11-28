import { describe, expect, it } from "vitest";
import { formatPythonError, parsePythonError } from "./errors";

describe("parsePythonError", () => {
  it("takes the line from the student's file, not from Pyodide's", () => {
    const traceback = [
      "Traceback (most recent call last):",
      '  File "/lib/python3.13/site-packages/_pyodide/_base.py", line 597, in eval_code_async',
      "    await CodeRunner(",
      '  File "<alumno>", line 3, in <module>',
      "NameError: name 'total' is not defined",
    ].join("\n");
    expect(parsePythonError(traceback)).toEqual({
      type: "NameError",
      line: 3,
      message: "name 'total' is not defined",
    });
  });

  it("uses the innermost frame of the student's program", () => {
    const traceback = [
      "Traceback (most recent call last):",
      '  File "<alumno>", line 5, in <module>',
      '  File "<alumno>", line 2, in suma',
      "ZeroDivisionError: division by zero",
    ].join("\n");
    expect(parsePythonError(traceback)).toMatchObject({ type: "ZeroDivisionError", line: 2 });
  });

  it("reads syntax errors", () => {
    const traceback = [
      '  File "<alumno>", line 2',
      "    print(i",
      "         ^",
      "SyntaxError: '(' was never closed",
      "",
    ].join("\n");
    expect(parsePythonError(traceback)).toEqual({
      type: "SyntaxError",
      line: 2,
      message: "'(' was never closed",
    });
  });

  it("accepts Pyodide's default file name and Windows line endings", () => {
    const traceback = 'File "<exec>", line 4, in <module>\r\nIndentationError: expected an indented block\r\n';
    expect(parsePythonError(traceback)).toMatchObject({ type: "IndentationError", line: 4 });
  });

  it("keeps the class name of a dotted exception", () => {
    expect(parsePythonError("pyodide.ffi.JsException: boom")).toMatchObject({ type: "JsException", message: "boom" });
  });

  it("falls back when the message does not look like a traceback", () => {
    expect(parsePythonError("algo raro (sin formato)", "PythonError")).toEqual({
      type: "PythonError",
      line: null,
      message: "algo raro (sin formato)",
    });
  });
});

describe("formatPythonError", () => {
  it("says the line in Spanish", () => {
    expect(formatPythonError({ type: "NameError", line: 3, message: "name 'x' is not defined" })).toBe(
      "NameError en la línea 3: name 'x' is not defined",
    );
  });

  it("works without line or message", () => {
    expect(formatPythonError({ type: "KeyboardInterrupt", line: null, message: "" })).toBe("KeyboardInterrupt");
  });
});
