// Class errors grouped by misconception (T11): pure calculation, no database.
// The route GET /api/clase/grupos loads the data and calls `buildClassGroups`.
import type { Diagnosis, Misconception, MisconceptionId } from "@/lib/types";

/** A diagnosis counts for its group only with this confidence or more. */
export const GROUP_MIN_CONFIDENCE = 0.6;
/** Recent examples shown per group (one per student). */
export const GROUP_MAX_EXAMPLES = 3;

export type GroupDiagnosis = Diagnosis & {
  id: number; // increasing: the latest of each student and exercise is the current one
  studentId: string;
  studentName: string;
  exerciseId: string;
  attemptId: number | null; // the diagnosed attempt, if known
  createdAt: Date;
  answer: string | null; // the diagnosed attempt's answer, if known
};

/** An attempt that passed. One after a diagnosis of the same exercise means that error is fixed there. */
export type PassedAttempt = { id: number; studentId: string; exerciseId: string; createdAt: Date };

export type GroupStudent = { id: string; name: string };
export type GroupExample = { studentName: string; answer: string; evidence: string };

export type ClassGroup = {
  category: MisconceptionId;
  name: string; // readable name from errores.json
  students: GroupStudent[];
  examples: GroupExample[];
};

/**
 * One group per typical error with at least one student. A student is in a
 * group when one of their current diagnoses (the latest of each exercise) has
 * that category with enough confidence, and they have not solved that exercise
 * after the diagnosis. `other` never makes a group.
 * Sorted by number of students, then by the order of the closed list.
 */
export function buildClassGroups(input: {
  diagnoses: readonly GroupDiagnosis[];
  misconceptions: readonly Misconception[];
  passedAttempts?: readonly PassedAttempt[];
}): ClassGroup[] {
  const active = activeDiagnoses(input.diagnoses, input.passedAttempts ?? []);

  const groups: ClassGroup[] = [];
  for (const misconception of input.misconceptions) {
    const matching = inGroup(active, misconception.id).sort((a, b) => b.id - a.id); // most recent first
    if (matching.length === 0) continue;

    const students = new Map<string, GroupStudent>();
    const examples: GroupExample[] = [];
    for (const d of matching) {
      if (students.has(d.studentId)) continue;
      students.set(d.studentId, { id: d.studentId, name: d.studentName });
      if (examples.length < GROUP_MAX_EXAMPLES) {
        examples.push({ studentName: d.studentName, answer: d.answer ?? "", evidence: d.evidence });
      }
    }

    groups.push({
      category: misconception.id,
      name: misconception.name,
      students: [...students.values()].sort((a, b) => a.name.localeCompare(b.name, "es")),
      examples,
    });
  }

  // Array.prototype.sort is stable: equal sizes keep the closed-list order.
  return groups.sort((a, b) => b.students.length - a.students.length);
}

const cellKey = (studentId: string, exerciseId: string) => `${studentId}\u0000${exerciseId}`;

/**
 * The current diagnoses (the latest of each student and exercise) whose exercise
 * the student has not solved after the diagnosis. Any category and confidence.
 */
export function activeDiagnoses(
  diagnoses: readonly GroupDiagnosis[],
  passedAttempts: readonly PassedAttempt[],
): GroupDiagnosis[] {
  const current = new Map<string, GroupDiagnosis>();
  for (const d of diagnoses) {
    const k = cellKey(d.studentId, d.exerciseId);
    const previous = current.get(k);
    if (!previous || d.id > previous.id) current.set(k, d);
  }

  const passedByCell = new Map<string, PassedAttempt[]>();
  for (const p of passedAttempts) {
    const k = cellKey(p.studentId, p.exerciseId);
    passedByCell.set(k, [...(passedByCell.get(k) ?? []), p]);
  }
  // Attempt ids grow with time, so compare them when the diagnosis knows its attempt
  // (timestamps can tie in the same millisecond); otherwise compare times.
  const solvedAfter = (d: GroupDiagnosis) =>
    (passedByCell.get(cellKey(d.studentId, d.exerciseId)) ?? []).some((p) =>
      d.attemptId !== null ? p.id > d.attemptId : p.createdAt.getTime() > d.createdAt.getTime(),
    );
  return [...current.values()].filter((d) => !solvedAfter(d));
}

/** The active diagnoses that put a student in the group of `category`. */
function inGroup(active: readonly GroupDiagnosis[], category: MisconceptionId): GroupDiagnosis[] {
  return active.filter((d) => d.category === category && d.confidence >= GROUP_MIN_CONFIDENCE);
}

/** Who is in the group of `category` now, and in which exercises they have that error. */
export function groupMembers(
  active: readonly GroupDiagnosis[],
  category: MisconceptionId,
): { studentId: string; exerciseIds: string[] }[] {
  const byStudent = new Map<string, string[]>();
  for (const d of inGroup(active, category)) {
    byStudent.set(d.studentId, [...(byStudent.get(d.studentId) ?? []), d.exerciseId]);
  }
  return [...byStudent].map(([studentId, exerciseIds]) => ({ studentId, exerciseIds: exerciseIds.sort() }));
}
