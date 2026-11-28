import { describe, expect, it } from "vitest";
import { attemptOutput, judge, MAX_ATTEMPT_OUTPUT } from "./resultado";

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
