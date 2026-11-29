// One student's file (#69): state of each exercise and how their diagnosis
// evolved turn by turn. Pure calculation; GET /api/clase/alumno/[id] loads the data.
import type { CellState, Diagnosis, Misconception } from "@/lib/types";
import type { T } from "@/lib/i18n/tipos";
import type { MoodId } from "./animo";
import { explainedBeforeSolving, type TeachingMark } from "./explicado";
import { cellState, type MapAttempt, type MapExercise } from "./mapa";

/** Latest tutor messages shown per exercise. */
export const FILE_MAX_MESSAGES = 6;

export type FileAttempt = MapAttempt & { id: number; answer: string };
export type FileDiagnosis = Diagnosis & {
  id: number; // increasing: gives the order
  exerciseId: string;
  attemptId: number | null; // null = it came from a message to the Tutor
  createdAt: Date;
};
export type FileMessage = { id: number; exerciseId: string; role: "student" | "tutor"; text: string };

export type FileDiagnosisStep = {
  category: Diagnosis["category"];
  name: string; // readable name; «Otro error» for `other`
  confidence: number;
  evidence: string;
  source: "attempt" | "tutor";
  createdAt: string; // ISO
};

export type FileExercise = {
  id: string;
  title: string;
  state: CellState;
  attempts: number;
  lastAnswer: string | null; // the student's latest answer (code or prediction)
  diagnoses: FileDiagnosisStep[]; // oldest first: how the diagnosis evolved
  messages: { role: "student" | "tutor"; text: string }[]; // latest FILE_MAX_MESSAGES, oldest first
  /** The teacher explained this error to the class and then the student solved it (#90). */
  solvedAfterExplanation: { name: string; explainedAt: string } | null;
};

export type StudentFile = {
  student: { id: string; name: string };
  exercises: FileExercise[];
  /** «¿Cómo os ha ido?» (#218): their latest answers, the newest first. Added by getStudentFile. */
  moods?: FileMood[];
};
/** `exercise`: the title of the exercise it answers (#237), or null for the old general answers. */
export type FileMood = { mood: MoodId; note: string | null; createdAt: Date; exercise: string | null };

export const OTHER_NAME = "Otro error (fuera de la lista)";

/**
 * The file of one student. Exercises keep the given order; those the student has
 * not touched (no attempts, diagnoses or messages) go after the rest.
 */
export function buildStudentFile(input: {
  student: { id: string; name: string };
  exercises: readonly MapExercise[];
  attempts: readonly FileAttempt[];
  diagnoses: readonly FileDiagnosis[];
  messages: readonly FileMessage[];
  misconceptions: readonly Misconception[];
  marks?: readonly TeachingMark[]; // «Lo he explicado» marks of the class
  now: Date;
  /** The teacher's language for «Otro error» (#273); Spanish (OTHER_NAME) by default. */
  t?: T;
}): StudentFile {
  const other = input.t ? input.t("profesor.comun.otroError") : OTHER_NAME;
  const names = new Map<string, string>(input.misconceptions.map((m) => [m.id, m.name]));
  const nameOf = (category: Diagnosis["category"]) =>
    category === "other" ? other : (names.get(category) ?? category);
  const passed = input.attempts.filter((a) => a.passed);
  const explained = (exerciseId: string) => {
    const mark = explainedBeforeSolving(input.marks ?? [], input.student.id, exerciseId, passed);
    return mark ? { name: nameOf(mark.category), explainedAt: mark.createdAt.toISOString() } : null;
  };
  const of = <T extends { exerciseId: string }>(items: readonly T[], id: string) =>
    items.filter((item) => item.exerciseId === id);

  const exercises = input.exercises.map((exercise): FileExercise => {
    const attempts = of(input.attempts, exercise.id).sort((a, b) => a.id - b.id);
    const diagnoses = of(input.diagnoses, exercise.id).sort((a, b) => a.id - b.id);
    const messages = of(input.messages, exercise.id).sort((a, b) => a.id - b.id);
    return {
      id: exercise.id,
      title: exercise.title,
      state: cellState(attempts, input.now),
      attempts: attempts.length,
      lastAnswer: attempts.at(-1)?.answer ?? null,
      diagnoses: diagnoses.map((d) => ({
        category: d.category,
        name: nameOf(d.category),
        confidence: d.confidence,
        evidence: d.evidence,
        source: d.attemptId === null ? "tutor" : "attempt",
        createdAt: d.createdAt.toISOString(),
      })),
      messages: messages.slice(-FILE_MAX_MESSAGES).map(({ role, text }) => ({ role, text })),
      solvedAfterExplanation: explained(exercise.id),
    };
  });

  const touched = (e: FileExercise) => e.attempts > 0 || e.diagnoses.length > 0 || e.messages.length > 0;
  return {
    student: input.student,
    exercises: [...exercises.filter(touched), ...exercises.filter((e) => !touched(e))],
  };
}
