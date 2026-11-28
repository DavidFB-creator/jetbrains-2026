import { describe, expect, it } from "vitest";
import { pickCurrentExercise } from "./progreso";

const exercises = [{ id: "a" }, { id: "b" }, { id: "c" }];

describe("pickCurrentExercise", () => {
  it("starts with the first exercise", () => {
    expect(pickCurrentExercise(exercises, new Set())?.id).toBe("a");
  });

  it("skips solved exercises", () => {
    expect(pickCurrentExercise(exercises, new Set(["a", "c"]))?.id).toBe("b");
  });

  it("shows the one the student picked, even if solved", () => {
    expect(pickCurrentExercise(exercises, new Set(["a"]), "a")?.id).toBe("a");
  });

  it("ignores an id that does not exist", () => {
    expect(pickCurrentExercise(exercises, new Set(["a"]), "nope")?.id).toBe("b");
  });

  it("returns null when everything is solved or there is nothing", () => {
    expect(pickCurrentExercise(exercises, new Set(["a", "b", "c"]))).toBeNull();
    expect(pickCurrentExercise([], new Set())).toBeNull();
  });
});
