import { describe, expect, it } from "vitest";
import {
  AHEAD_MAX_ATTEMPTS_PER_EXERCISE,
  STUCK_AFTER_MS,
  STUCK_MIN_FAILED_ATTEMPTS,
  buildClassMap,
  cellState,
  type MapAttempt,
} from "./mapa";

const now = new Date("2026-11-28T10:00:00Z");
const ago = (ms: number) => new Date(now.getTime() - ms);
const at = (passed: boolean, msAgo = 0, studentId = "s1", exerciseId = "e1"): MapAttempt => ({
  studentId,
  exerciseId,
  passed,
  createdAt: ago(msAgo),
});

describe("cellState", () => {
  it("is not_started without attempts", () => {
    expect(cellState([], now)).toBe("not_started");
  });

  it("is in_progress with a recent failed attempt", () => {
    expect(cellState([at(false, 1000)], now)).toBe("in_progress");
  });

  it("is solved if any attempt passed, even after many failures", () => {
    const attempts = [at(false, 9 * 60_000), at(false, 8 * 60_000), at(false, 7 * 60_000), at(true, 1000)];
    expect(cellState(attempts, now)).toBe("solved");
  });

  it("is stuck with the minimum number of failed attempts", () => {
    const attempts = Array.from({ length: STUCK_MIN_FAILED_ATTEMPTS }, () => at(false, 1000));
    expect(cellState(attempts, now)).toBe("stuck");
    expect(cellState(attempts.slice(1), now)).toBe("in_progress");
  });

  it("is stuck when too much time passed since the first attempt", () => {
    expect(cellState([at(false, STUCK_AFTER_MS + 1)], now)).toBe("stuck");
    expect(cellState([at(false, STUCK_AFTER_MS)], now)).toBe("in_progress");
  });

  it("uses the first attempt for the time limit, whatever the order", () => {
    expect(cellState([at(false, 1000), at(false, STUCK_AFTER_MS + 1)], now)).toBe("stuck");
  });
});

describe("buildClassMap", () => {
  const exercises = [
    { id: "e1", title: "Uno" },
    { id: "e2", title: "Dos" },
  ];
  const ana = { id: "s1", name: "Ana" };
  const bea = { id: "s2", name: "Bea" };
  const carlos = { id: "s3", name: "Carlos" };

  it("is empty without students", () => {
    const map = buildClassMap({ students: [], exercises, attempts: [], now });
    expect(map).toEqual({ students: [], exercises, cells: [], needsSupport: [], ahead: [] });
  });

  it("has one cell per student and exercise with its attempts count", () => {
    const map = buildClassMap({
      students: [ana, bea],
      exercises,
      attempts: [at(false, 1000, "s1", "e1"), at(true, 500, "s1", "e1")],
      now,
    });
    expect(map.cells).toEqual([
      { studentId: "s1", exerciseId: "e1", state: "solved", attempts: 2 },
      { studentId: "s1", exerciseId: "e2", state: "not_started", attempts: 0 },
      { studentId: "s2", exerciseId: "e1", state: "not_started", attempts: 0 },
      { studentId: "s2", exerciseId: "e2", state: "not_started", attempts: 0 },
    ]);
  });

  it("ignores attempts of unknown students or exercises", () => {
    const map = buildClassMap({
      students: [ana],
      exercises,
      attempts: [at(false, 0, "ghost", "e1"), at(false, 0, "s1", "old-exercise")],
      now,
    });
    expect(map.cells.every((c) => c.attempts === 0)).toBe(true);
  });

  it("lists students with enough stuck exercises as needing support", () => {
    const stuckIn = (studentId: string, exerciseId: string) =>
      Array.from({ length: STUCK_MIN_FAILED_ATTEMPTS }, () => at(false, 1000, studentId, exerciseId));
    const map = buildClassMap({
      students: [ana, bea],
      exercises,
      attempts: [...stuckIn("s1", "e1"), ...stuckIn("s1", "e2"), ...stuckIn("s2", "e1")],
      now,
    });
    expect(map.needsSupport).toEqual([ana]);
  });

  it("lists students who solved everything at the first try or almost as ahead", () => {
    const slow = Array.from({ length: AHEAD_MAX_ATTEMPTS_PER_EXERCISE }, () => at(false, 3000, "s3", "e2"));
    const map = buildClassMap({
      students: [ana, bea, carlos],
      exercises,
      attempts: [
        // Ana: first try in e1, second try in e2 → ahead.
        at(true, 1000, "s1", "e1"),
        at(false, 2000, "s1", "e2"),
        at(true, 1000, "s1", "e2"),
        // Bea: only e1 solved → not ahead.
        at(true, 1000, "s2", "e1"),
        // Carlos: e2 solved after too many attempts → not ahead.
        at(true, 1000, "s3", "e1"),
        ...slow,
        at(true, 1000, "s3", "e2"),
      ],
      now,
    });
    expect(map.ahead).toEqual([ana]);
    expect(map.needsSupport).toEqual([]);
  });

  it("nobody is ahead when there are no exercises", () => {
    const map = buildClassMap({ students: [ana], exercises: [], attempts: [], now });
    expect(map.ahead).toEqual([]);
  });
});
