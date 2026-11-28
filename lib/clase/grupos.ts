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
  answer: string | null; // the diagnosed attempt's answer, if known
};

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
 * that category with enough confidence. `other` never makes a group.
 * Sorted by number of students, then by the order of the closed list.
 */
export function buildClassGroups(input: {
  diagnoses: readonly GroupDiagnosis[];
  misconceptions: readonly Misconception[];
}): ClassGroup[] {
  const current = new Map<string, GroupDiagnosis>();
  for (const d of input.diagnoses) {
    const key = `${d.studentId}\u0000${d.exerciseId}`;
    const previous = current.get(key);
    if (!previous || d.id > previous.id) current.set(key, d);
  }

  const groups: ClassGroup[] = [];
  for (const misconception of input.misconceptions) {
    const matching = [...current.values()]
      .filter((d) => d.category === misconception.id && d.confidence >= GROUP_MIN_CONFIDENCE)
      .sort((a, b) => b.id - a.id); // most recent first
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
