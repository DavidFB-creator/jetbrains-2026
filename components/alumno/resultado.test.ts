import { describe, expect, it } from "vitest";
import { attemptOutput, compararLineas, judge, MAX_ATTEMPT_OUTPUT, MAX_LINEAS_COMPARADAS } from "./resultado";

const nameError = { type: "NameError", line: 2, message: "name 'x' is not defined" };

describe("judge", () => {
  it("passes when the output matches, ignoring trailing spaces", () => {
    expect(judge({ output: "1\n2  \n", error: null, timedOut: false }, "1\n2\n")).toEqual({
      kind: "passed",
      output: "1\n2  \n",
    });
  });

  it("fails when the output differs", () => {
    expect(judge({ output: "1\n2\n", error: null, timedOut: false }, "1\n2\n3\n").kind).toBe("wrong");
  });

  it("fails on a Python error even if the output so far matches", () => {
    expect(judge({ output: "1\n", error: nameError, timedOut: false }, "1\n")).toEqual({
      kind: "error",
      output: "1\n",
      error: "NameError en la línea 2: name 'x' is not defined",
    });
  });

  it("reports a timeout", () => {
    expect(judge({ output: "", error: null, timedOut: true }, "1\n")).toEqual({ kind: "timeout" });
  });
});

describe("attemptOutput", () => {
  it("adds the error line to what was printed", () => {
    expect(attemptOutput({ output: "1\n", error: nameError, timedOut: false })).toBe(
      "1\nNameError en la línea 2: name 'x' is not defined\n",
    );
  });

  it("keeps plain output as is", () => {
    expect(attemptOutput({ output: "1\n2\n", error: null, timedOut: false })).toBe("1\n2\n");
  });

  it("never goes over the API limit", () => {
    const long = "x".repeat(MAX_ATTEMPT_OUTPUT);
    expect(attemptOutput({ output: long, error: nameError, timedOut: false })).toHaveLength(MAX_ATTEMPT_OUTPUT);
  });
});

describe("compararLineas", () => {
  it("marks where the output stops matching, and the missing line", () => {
    expect(compararLineas("1\n2\n3\n4\n", "1\n2\n3\n4\n5\n")).toEqual([
      { numero: 1, tuya: "1", esperada: "1", igual: true },
      { numero: 2, tuya: "2", esperada: "2", igual: true },
      { numero: 3, tuya: "3", esperada: "3", igual: true },
      { numero: 4, tuya: "4", esperada: "4", igual: true },
      { numero: 5, tuya: null, esperada: "5", igual: false },
    ]);
  });

  it("marks extra and different lines, ignoring trailing spaces like «Comprobar»", () => {
    expect(compararLineas("0  \n1\n2\n9\n", "0\n1\n2\n")).toEqual([
      { numero: 1, tuya: "0", esperada: "0", igual: true },
      { numero: 2, tuya: "1", esperada: "1", igual: true },
      { numero: 3, tuya: "2", esperada: "2", igual: true },
      { numero: 4, tuya: "9", esperada: null, igual: false },
    ]);
    expect(compararLineas("hola\n", "adiós\n")).toEqual([{ numero: 1, tuya: "hola", esperada: "adiós", igual: false }]);
  });

  it("shows the expected lines when nothing was printed, and stops at a limit", () => {
    expect(compararLineas("", "1\n")).toEqual([{ numero: 1, tuya: null, esperada: "1", igual: false }]);
    expect(compararLineas("x\n".repeat(500), "x\n")).toHaveLength(MAX_LINEAS_COMPARADAS);
  });
});
