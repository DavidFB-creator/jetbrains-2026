// Alumnitos (#214): the database part. Server only.
import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { resolverApariencia, type Apariencia } from "./apariencia";
import { veSecreto } from "./secreto";

/** The student's appearance (the saved one, or their stable default), or null if the student doesn't exist. */
export async function getApariencia(studentId: string): Promise<Apariencia | null> {
  const [row] = await db
    .select({ appearance: schema.students.appearance, name: schema.students.name })
    .from(schema.students)
    .where(eq(schema.students.id, studentId));
  return row ? resolverApariencia(row.appearance, studentId, veSecreto(row.name)) : null;
}

/** Whether this student may wear the secret costume (#259), or null if the student doesn't exist. */
export async function veSecretoAlumno(studentId: string): Promise<boolean | null> {
  const [row] = await db.select({ name: schema.students.name }).from(schema.students).where(eq(schema.students.id, studentId));
  return row ? veSecreto(row.name) : null;
}

/** Saves it for this student only. False if the student doesn't exist. The appearance must be valid. */
export async function guardarApariencia(studentId: string, apariencia: Apariencia): Promise<boolean> {
  const updated = await db
    .update(schema.students)
    .set({ appearance: apariencia })
    .where(eq(schema.students.id, studentId))
    .returning({ id: schema.students.id });
  return updated.length > 0;
}

/** Every student's appearance, by id (saved or default), for the class map. */
export async function aparienciasDeLaClase(): Promise<Map<string, Apariencia>> {
  const rows = await db
    .select({ id: schema.students.id, appearance: schema.students.appearance, name: schema.students.name })
    .from(schema.students);
  return new Map(rows.map((r) => [r.id, resolverApariencia(r.appearance, r.id, veSecreto(r.name))]));
}
