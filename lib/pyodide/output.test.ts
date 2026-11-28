import { describe, expect, it } from "vitest";
import { normalizeOutput, outputsMatch } from "./output";

describe("outputsMatch", () => {
  it("ignores trailing spaces and newlines", () => {
    expect(outputsMatch("1\n2\n3", "1\n2\n3\n")).toBe(true);
    expect(outputsMatch("1  \n2\t\n3\n\n", "1\n2\n3\n")).toBe(true);
  });

  it("ignores Windows line endings", () => {
    expect(outputsMatch("1\r\n2\r\n", "1\n2\n")).toBe(true);
  });

  it("does not ignore leading spaces or missing lines", () => {
    expect(outputsMatch(" 1\n2\n", "1\n2\n")).toBe(false);
    expect(outputsMatch("1\n2\n", "1\n2\n3\n")).toBe(false);
    expect(outputsMatch("1\n\n2\n", "1\n2\n")).toBe(false);
  });
});

describe("normalizeOutput", () => {
  it("returns an empty string for blank output", () => {
    expect(normalizeOutput(" \n\n")).toBe("");
  });
});
