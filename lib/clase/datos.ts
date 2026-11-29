import "server-only";
import { asc, eq } from "drizzle-orm";
import { connection } from "next/server";
import { db, schema } from "@/lib/db";
import { getExercises, getMisconceptions } from "@/lib/exercises";
import { studentMoods } from "./animo-servidor";
import { buildStudentFile, type StudentFile } from "./ficha";
import { buildClassGroups, type ClassGroup, type GroupDiagnosis, type PassedAttempt } from "./grupos";
import { buildClassMap, type ClassMap } from "./mapa";
import { soloDeClase } from "./parecido";
import { idiomaContenido } from "@/lib/i18n/servidor";
import { tDe } from "@/lib/i18n/traducir";

/**
 * One student's file (#69), or null if the student does not exist.
 * Always read at request time. Callers with a try/catch must await connection() before it.
 */
export async function getStudentFile(studentId: string): Promise<StudentFile | null> {
  const idioma = await idiomaContenido();
  await connection();
  const { students, attempts, diagnoses, tutorMessages } = schema;
  const [student] = await db
    .select({ id: students.id, name: students.name })
    .from(students)
    .where(eq(students.id, studentId));
  if (!student) return null;

  const t = schema.teachingMarks;
  const [exercises, misconceptions, marks, attemptRows, diagnosisRows, messageRows, moods] = await Promise.all([
    getExercises(idioma),
    getMisconceptions(idioma),
    db.select({ id: t.id, category: t.category, members: t.members, createdAt: t.createdAt }).from(t).orderBy(t.id),
    db
      .select({
        id: attempts.id,
        studentId: attempts.studentId,
        exerciseId: attempts.exerciseId,
        passed: attempts.passed,
        answer: attempts.answer,
        createdAt: attempts.createdAt,
      })
      .from(attempts)
      .where(eq(attempts.studentId, studentId)),
    db
      .select({
        id: diagnoses.id,
        exerciseId: diagnoses.exerciseId,
        attemptId: diagnoses.attemptId,
        category: diagnoses.category,
        confidence: diagnoses.confidence,
        evidence: diagnoses.evidence,
        createdAt: diagnoses.createdAt,
      })
      .from(diagnoses)
      .where(eq(diagnoses.studentId, studentId)),
    db
      .select({ id: tutorMessages.id, exerciseId: tutorMessages.exerciseId, role: tutorMessages.role, text: tutorMessages.text })
      .from(tutorMessages)
      .where(eq(tutorMessages.studentId, studentId)),
    studentMoods(studentId),
  ]);
  // The bank's retos (#262) are not class work: the file only shows the class's exercises.
  const ids = new Set(exercises.map((exercise) => exercise.id));
  const file = buildStudentFile({
    student,
    exercises: exercises.map(({ id, title }) => ({ id, title })),
    attempts: soloDeClase(attemptRows, ids),
    diagnoses: soloDeClase(diagnosisRows, ids),
    messages: soloDeClase(messageRows, ids),
    misconceptions,
    marks,
    now: new Date(), // read after connection(): only at request time
    t: tDe(idioma),
  });
  const titleOf = new Map(exercises.map((e) => [e.id, e.title]));
  return {
    ...file,
    moods: moods.map(({ exerciseId, ...m }) => ({ ...m, exercise: exerciseId ? (titleOf.get(exerciseId) ?? null) : null })),
  };
}

/**
 * Errors of the class grouped by misconception, from the database.
 * Always read at request time. Callers with a try/catch must await connection() before it.
 */
export async function getClassGroups(): Promise<ClassGroup[]> {
  const idioma = await idiomaContenido();
  await connection();
  const [misconceptions, { diagnoses, passedAttempts }] = await Promise.all([getMisconceptions(idioma), loadGroupData()]);
  return buildClassGroups({ diagnoses, misconceptions, passedAttempts });
}

/**
 * Every diagnosis (with the student's name and answer) and every passing attempt: what the groups are made of.
 * Only the class's exercises: a reto of the bank (#262) never puts a student in a group or in «Para mañana».
 */
export async function loadGroupData(): Promise<{ diagnoses: GroupDiagnosis[]; passedAttempts: PassedAttempt[] }> {
  const idioma = await idiomaContenido();
  const { diagnoses, students, attempts } = schema;
  const [exercises, rows, passedAttempts] = await Promise.all([
    getExercises(idioma),
    db
      .select({
        id: diagnoses.id,
        studentId: diagnoses.studentId,
        studentName: students.name,
        exerciseId: diagnoses.exerciseId,
        attemptId: diagnoses.attemptId,
        createdAt: diagnoses.createdAt,
        category: diagnoses.category,
        confidence: diagnoses.confidence,
        evidence: diagnoses.evidence,
        answer: attempts.answer,
      })
      .from(diagnoses)
      .innerJoin(students, eq(students.id, diagnoses.studentId))
      .leftJoin(attempts, eq(attempts.id, diagnoses.attemptId)),
    // Passing attempts: a student who solved the exercise after the diagnosis leaves that group.
    db
      .select({
        id: attempts.id,
        studentId: attempts.studentId,
        exerciseId: attempts.exerciseId,
        createdAt: attempts.createdAt,
      })
      .from(attempts)
      .where(eq(attempts.passed, true)),
  ]);
  const ids = new Set(exercises.map((exercise) => exercise.id));
  return { diagnoses: soloDeClase(rows, ids), passedAttempts: soloDeClase(passedAttempts, ids) };
}

/** Current class map from the database. Always read at request time: it is live data. */
export async function getClassMap(now?: Date): Promise<ClassMap> {
  const idioma = await idiomaContenido();
  await connection(); // callers with a try/catch must await connection() before it (see the route)
  const [exercises, students, attempts] = await Promise.all([
    getExercises(idioma),
    db
      .select({ id: schema.students.id, name: schema.students.name })
      .from(schema.students)
      .orderBy(asc(schema.students.name), asc(schema.students.createdAt)),
    db
      .select({
        studentId: schema.attempts.studentId,
        exerciseId: schema.attempts.exerciseId,
        passed: schema.attempts.passed,
        createdAt: schema.attempts.createdAt,
      })
      .from(schema.attempts),
  ]);
  return buildClassMap({
    students,
    exercises: exercises.map(({ id, title }) => ({ id, title })),
    // The columns are the class's exercises; the bank's retos (#262) do not count in it.
    attempts: soloDeClase(attempts, new Set(exercises.map((exercise) => exercise.id))),
    now: now ?? new Date(), // read after connection(): only at request time
  });
}
