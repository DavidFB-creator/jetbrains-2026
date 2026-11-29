// Database schema: the contract in agents/FLUJO.md («Base de datos»).
// Only ADD columns or tables here; never rename or delete them.
import { blob, index, integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { Apariencia } from "../alumnitos/apariencia"; // relative, like ../types: drizzle-kit loads this file too
import { MISCONCEPTION_IDS, type ExplanationOption } from "../types"; // relative: drizzle-kit loads this file too
import { MOOD_IDS } from "../clase/animo"; // relative too: that file imports nothing

const createdAt = () =>
  integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date());

const id = () => integer("id").primaryKey({ autoIncrement: true });

export const students = sqliteTable("students", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  createdAt: createdAt(),
  // The student's alumnito (#214): catalogue ids only. Null until they choose one: then there is
  // a stable default taken from their id (lib/alumnitos/apariencia.ts).
  appearance: text("appearance", { mode: "json" }).$type<Apariencia>(),
});

export const attempts = sqliteTable(
  "attempts",
  {
    id: id(),
    studentId: text("student_id")
      .notNull()
      .references(() => students.id),
    exerciseId: text("exercise_id").notNull(),
    answer: text("answer").notNull(), // code (fix, parsons) or prediction (predict)
    output: text("output").notNull(),
    passed: integer("passed", { mode: "boolean" }).notNull(),
    timedOut: integer("timed_out", { mode: "boolean" }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("attempts_student_exercise_idx").on(t.studentId, t.exerciseId)],
);

export const tutorMessages = sqliteTable(
  "tutor_messages",
  {
    id: id(),
    studentId: text("student_id")
      .notNull()
      .references(() => students.id),
    exerciseId: text("exercise_id").notNull(),
    role: text("role", { enum: ["student", "tutor"] }).notNull(),
    text: text("text").notNull(),
    hintLevel: integer("hint_level"),
    createdAt: createdAt(),
  },
  (t) => [index("tutor_messages_student_exercise_idx").on(t.studentId, t.exerciseId)],
);

/** The latest diagnosis of each student and exercise is the current one: it is their memory. */
export const diagnoses = sqliteTable(
  "diagnoses",
  {
    id: id(),
    studentId: text("student_id")
      .notNull()
      .references(() => students.id),
    exerciseId: text("exercise_id").notNull(),
    attemptId: integer("attempt_id").references(() => attempts.id),
    category: text("category", { enum: [...MISCONCEPTION_IDS, "other"] }).notNull(),
    confidence: real("confidence").notNull(), // 0..1
    evidence: text("evidence").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("diagnoses_student_exercise_idx").on(t.studentId, t.exerciseId)],
);

export const explanations = sqliteTable("explanations", {
  id: id(),
  category: text("category", { enum: [...MISCONCEPTION_IDS, "other"] }).notNull(),
  options: text("options", { mode: "json" }).$type<ExplanationOption[]>().notNull(), // 2–3 options
  chosenIndex: integer("chosen_index"),
  editedText: text("edited_text"),
  createdAt: createdAt(),
});

export const plans = sqliteTable("plans", {
  id: id(),
  proposal: text("proposal", { mode: "json" }).$type<unknown>().notNull(),
  status: text("status", { enum: ["draft", "approved", "discarded"] })
    .notNull()
    .default("draft"),
  teacherNotes: text("teacher_notes"),
  createdAt: createdAt(),
});

/** A student who was in a group when the teacher explained it, and the exercises where they had that error. */
export type TeachingMarkMember = { studentId: string; exerciseIds: string[] };

/**
 * «Lo he explicado» (#90): when the teacher explained a typical error to the class.
 * `members` is the group at that moment, so the progress counts only those students.
 * One active mark per category; undoing it deletes the row.
 */
export const teachingMarks = sqliteTable("teaching_marks", {
  id: id(),
  category: text("category", { enum: [...MISCONCEPTION_IDS, "other"] }).notNull(),
  explanationId: integer("explanation_id").references(() => explanations.id), // the chosen explanation, if any
  members: text("members", { mode: "json" }).$type<TeachingMarkMember[]>().notNull(),
  createdAt: createdAt(),
});

/**
 * Families (#198): the code a family uses to see its child, read-only. Only its hash is kept,
 * never the code. One active code per student: a new one revokes the previous one, and
 * revoking a code also ends the family cookie issued with it.
 */
export const familyAccess = sqliteTable(
  "family_access",
  {
    id: id(),
    studentId: text("student_id")
      .notNull()
      .references(() => students.id),
    codeHash: text("code_hash").notNull().unique(),
    createdAt: createdAt(),
    revokedAt: integer("revoked_at", { mode: "timestamp_ms" }),
  },
  (t) => [index("family_access_student_idx").on(t.studentId)],
);

/** Office hours (#198): when students and families may write to the teacher. Server time zone. */
export const officeHours = sqliteTable("office_hours", {
  id: id(),
  weekday: integer("weekday").notNull(), // 1–7, Monday = 1
  start: text("start").notNull(), // "HH:MM", 24 h, start < end
  end: text("end").notNull(),
  createdAt: createdAt(),
});

/** Messages to the teacher (#198) from a student or their family, and the teacher's reply. Plain text. */
export const messages = sqliteTable(
  "messages",
  {
    id: id(),
    studentId: text("student_id")
      .notNull()
      .references(() => students.id),
    from: text("sender", { enum: ["alumno", "familia"] }).notNull(), // «from» is an SQL keyword
    body: text("body").notNull(), // 1–500 characters
    createdAt: createdAt(),
    readAt: integer("read_at", { mode: "timestamp_ms" }),
    reply: text("reply"), // 1–1000 characters
    repliedAt: integer("replied_at", { mode: "timestamp_ms" }),
    // When the student or the family saw the reply (#346): the teacher's double blue tick.
    replyReadAt: integer("reply_read_at", { mode: "timestamp_ms" }),
  },
  (t) => [index("messages_student_from_idx").on(t.studentId, t.from)],
);

/**
 * The teacher's whiteboard (#201): one row (id 1), the current one. `strokes` is the JSON of
 * the strokes as /api/clase/pizarra validated them (components/pizarra/trazos.ts): kept as
 * text so GET /api/pizarra can send it as it is. `shared`: the students can see it.
 */
export const whiteboards = sqliteTable("whiteboards", {
  id: integer("id").primaryKey(),
  strokes: text("strokes").notNull().default("[]"),
  shared: integer("shared", { mode: "boolean" }).notNull().default(false),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  // Last sign of life from the teacher's whiteboard page. «Shared» is a setting that survives
  // closing the tab; the students' notice also needs the page to be open (see PRESENCIA_MS).
  seenAt: integer("seen_at", { mode: "timestamp_ms" }),
});

/**
 * «¿Cómo te ha ido?» (#218, #237): how a student felt after solving an exercise, one of the 6
 * options with Kodee, and an optional sentence (at most 140 characters). One per student and
 * exercise: answering the same exercise again replaces it (lib/clase/animo-servidor.ts).
 * `exerciseId` is null in the rows from before #237, when the question was a general one.
 */
export const moodCheckins = sqliteTable(
  "mood_checkins",
  {
    id: id(),
    studentId: text("student_id")
      .notNull()
      .references(() => students.id),
    mood: text("mood", { enum: MOOD_IDS }).notNull(),
    note: text("note"),
    createdAt: createdAt(),
    exerciseId: text("exercise_id"), // #237; null in the old rows
  },
  (t) => [index("mood_checkins_student_idx").on(t.studentId, t.createdAt)],
);

/**
 * «Levantar la mano» (#219): one row each time a student raises their hand. `loweredAt` is set
 * when they lower it or the teacher does; a hand also goes down by itself after 30 minutes
 * (lib/clase/manos.ts). At most one raised hand per student at a time.
 */
export const raisedHands = sqliteTable(
  "raised_hands",
  {
    id: id(),
    studentId: text("student_id")
      .notNull()
      .references(() => students.id),
    createdAt: createdAt(),
    loweredAt: integer("lowered_at", { mode: "timestamp_ms" }),
    // Last sign of life from the student's page while the hand is up (null: never sent, as with
    // the demo scripts; then only the 30-minute expiry applies). See HAND_PRESENCE_MS.
    seenAt: integer("seen_at", { mode: "timestamp_ms" }),
  },
  (t) => [index("raised_hands_student_idx").on(t.studentId, t.loweredAt)],
);

/**
 * Class diary for the families (#216): the day's whiteboard as a PNG and one sentence of what was
 * learnt («Hoy hemos aprendido a contar con range»). The same for every family, and never about
 * any student. The image is kept here (1 MB at most) and only served to a family or the teacher.
 */
export const classDiary = sqliteTable("class_diary", {
  id: id(),
  text: text("text").notNull(), // 1–200 characters
  image: blob("image", { mode: "buffer" }).notNull(), // PNG
  createdAt: createdAt(),
});
