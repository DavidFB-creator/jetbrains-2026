import { describe, expect, it } from "vitest";
import { aliasLabel, assignAliases, hideName, parseAliasTable } from "./alias";

describe("assignAliases", () => {
  it("numbers new ids from 1, in id order (not in the order they come)", () => {
    expect(assignAliases({}, ["c", "a", "b"])).toEqual({ a: 1, b: 2, c: 3 });
  });

  it("keeps existing aliases, whatever the order of later refreshes", () => {
    const first = assignAliases({}, ["a", "b", "c"]);
    expect(assignAliases(first, ["c", "b", "a"])).toBe(first); // nothing new: same table
    expect(assignAliases(first, ["b"])).toBe(first);
  });

  it("new students get the next numbers and old ones keep theirs", () => {
    const first = assignAliases({}, ["m", "z"]);
    expect(assignAliases(first, ["z", "a", "m", "b"])).toEqual({ m: 1, z: 2, a: 3, b: 4 });
  });

  it("ignores repeated ids", () => {
    expect(assignAliases({}, ["a", "a"])).toEqual({ a: 1 });
  });

  it("labels", () => {
    expect(aliasLabel(3)).toBe("Alumno 3");
  });
});

describe("hideName", () => {
  it("replaces the name in free text, ignoring case", () => {
    expect(hideName("Hola, Lucía. LUCÍA dice que llega al 5", "Lucía", "Alumno 2")).toBe(
      "Hola, Alumno 2. Alumno 2 dice que llega al 5",
    );
  });

  it("treats the name as text, not as a regular expression", () => {
    expect(hideName("a.b y axb", "a.b", "X")).toBe("X y axb");
    expect(hideName("texto", "  ", "X")).toBe("texto");
  });
});

describe("parseAliasTable", () => {
  it("reads a stored table and drops invalid entries", () => {
    expect(parseAliasTable('{"a":1,"b":"2","c":0,"d":2.5,"e":3}')).toEqual({ a: 1, e: 3 });
  });

  it("returns an empty table for nothing or broken JSON", () => {
    expect(parseAliasTable(null)).toEqual({});
    expect(parseAliasTable("{oops")).toEqual({});
    expect(parseAliasTable("[1,2]")).toEqual({});
  });
});
