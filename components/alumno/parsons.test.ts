import { describe, expect, it } from "vitest";
import { blockOf, buildProgram, changeIndent, initialLines, MAX_INDENT_LEVEL, moveLine } from "./parsons";

const lines = initialLines(["print(total)", "total = 0", "for i in range(3):", "total = total + i"]);
const texts = (list: { text: string }[]) => list.map((line) => line.text);

describe("initialLines", () => {
  it("keeps the order received, unindented, with stable ids", () => {
    expect(lines).toEqual([
      { id: 0, text: "print(total)", indent: 0 },
      { id: 1, text: "total = 0", indent: 0 },
      { id: 2, text: "for i in range(3):", indent: 0 },
      { id: 3, text: "total = total + i", indent: 0 },
    ]);
  });
});

describe("moveLine", () => {
  it("moves a line down and up", () => {
    expect(texts(moveLine(lines, 0, 3))).toEqual(["total = 0", "for i in range(3):", "total = total + i", "print(total)"]);
    expect(texts(moveLine(lines, 2, 0))).toEqual(["for i in range(3):", "print(total)", "total = 0", "total = total + i"]);
  });

  it("ignores moves out of the list", () => {
    expect(moveLine(lines, 0, -1)).toEqual(lines);
    expect(moveLine(lines, 3, 4)).toEqual(lines);
  });

  it("does not change the original list", () => {
    moveLine(lines, 0, 3);
    expect(texts(lines)[0]).toBe("print(total)");
  });
});

describe("changeIndent", () => {
  it("indents and unindents one line", () => {
    const indented = changeIndent(lines, 3, 1);
    expect(indented[3].indent).toBe(1);
    expect(indented[2].indent).toBe(0);
    expect(changeIndent(indented, 3, -1)[3].indent).toBe(0);
  });

  it("stays between 0 and the maximum", () => {
    expect(changeIndent(lines, 0, -1)[0].indent).toBe(0);
    let deep = lines;
    for (let i = 0; i < MAX_INDENT_LEVEL + 2; i++) deep = changeIndent(deep, 0, 1);
    expect(deep[0].indent).toBe(MAX_INDENT_LEVEL);
  });
});

describe("buildProgram", () => {
  it("joins the lines with four spaces per indentation level", () => {
    let program = moveLine(lines, 0, 3); // total = 0 / for / total = total + i / print
    program = changeIndent(program, 2, 1);
    expect(buildProgram(program)).toBe("total = 0\nfor i in range(3):\n    total = total + i\nprint(total)\n");
  });
});

describe("blockOf", () => {
  // total = 0 / for i in range(3): / ··total = total + i / print(total)
  const ordered = changeIndent(moveLine(lines, 0, 3), 2, 1);

  it("finds the line that opens the block an indented line is in", () => {
    expect(blockOf(ordered, 2)?.text).toBe("for i in range(3):");
  });

  it("says nothing for an unindented line", () => {
    expect(blockOf(ordered, 0)).toBeNull();
    expect(blockOf(ordered, 3)).toBeNull();
  });

  it("says nothing when the line above does not open a block", () => {
    // total = 0 / ··for i in range(3): — indented under a line without «:».
    expect(blockOf(changeIndent(ordered, 1, 1), 1)).toBeNull();
    // Indented at the very top.
    expect(blockOf(changeIndent(ordered, 0, 1), 0)).toBeNull();
  });

  it("skips deeper lines on the way up", () => {
    // for / ··total = total + i / ··print(total): the print is in the for too.
    const both = changeIndent(ordered, 3, 1);
    expect(blockOf(both, 3)?.text).toBe("for i in range(3):");
  });

  it("needs exactly one level more than the block", () => {
    expect(blockOf(changeIndent(ordered, 2, 1), 2)).toBeNull();
  });
});
