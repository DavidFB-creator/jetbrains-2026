// «Lo he explicado» (#90): did the teacher's explanation work? Pure calculation.
import type { MisconceptionId } from "@/lib/types";
import type { PassedAttempt } from "./grupos";

export type TeachingMember = { studentId: string; exerciseIds: string[] };
export type TeachingMark = {
  id: number;
  category: MisconceptionId | "other";
  members: TeachingMember[]; // the group when the teacher explained it
  createdAt: Date;
};

/** A member counts as solved when they pass one of their exercises of that error after the explanation. */
export function solvedSince(mark: TeachingMark, member: TeachingMember, passed: readonly PassedAttempt[]): boolean {
  return passed.some(
    (p) =>
      p.studentId === member.studentId &&
      member.exerciseIds.includes(p.exerciseId) &&
      p.createdAt.getTime() > mark.createdAt.getTime(),
  );
}

/** «Desde entonces, `solved` de `total` lo han resuelto». Only students who were in the group count. */
export function teachingProgress(
  mark: TeachingMark,
  passed: readonly PassedAttempt[],
): { total: number; solved: number } {
  return {
    total: mark.members.length,
    solved: mark.members.filter((member) => solvedSince(mark, member, passed)).length,
  };
}

/**
 * For the student file: the mark after which this student solved this exercise
 * (the student was in that group with this exercise), or null.
 */
export function explainedBeforeSolving(
  marks: readonly TeachingMark[],
  studentId: string,
  exerciseId: string,
  passed: readonly PassedAttempt[],
): TeachingMark | null {
  return (
    marks.find((mark) => {
      const member = mark.members.find((m) => m.studentId === studentId && m.exerciseIds.includes(exerciseId));
      return member !== undefined && solvedSince(mark, { studentId, exerciseIds: [exerciseId] }, passed);
    }) ?? null
  );
}
