// Class diary for the families (#216): the database part. Server only.
import "server-only";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { ENTRADAS_FAMILIA } from "./diario";

/** One entry without its image: the image is served apart, only to a family or the teacher. */
export type EntradaDiario = { id: number; text: string; createdAt: string };

export async function crearEntrada(text: string, png: Buffer, now = new Date()): Promise<number> {
  const [row] = await db.insert(schema.classDiary).values({ text, image: png, createdAt: now }).returning({ id: schema.classDiary.id });
  return row.id;
}

/** The latest entries, the newest first. */
export async function listarEntradas(limit = ENTRADAS_FAMILIA): Promise<EntradaDiario[]> {
  const rows = await db
    .select({ id: schema.classDiary.id, text: schema.classDiary.text, createdAt: schema.classDiary.createdAt })
    .from(schema.classDiary)
    .orderBy(desc(schema.classDiary.createdAt), desc(schema.classDiary.id))
    .limit(limit);
  return rows.map((r) => ({ id: r.id, text: r.text, createdAt: r.createdAt.toISOString() }));
}

export async function imagenDe(id: number): Promise<Buffer | null> {
  const [row] = await db.select({ image: schema.classDiary.image }).from(schema.classDiary).where(eq(schema.classDiary.id, id));
  return row ? Buffer.from(row.image) : null;
}

/** False if it didn't exist. */
export async function borrarEntrada(id: number): Promise<boolean> {
  const deleted = await db.delete(schema.classDiary).where(eq(schema.classDiary.id, id)).returning({ id: schema.classDiary.id });
  return deleted.length > 0;
}

/** The PNG as a response: only for whoever already passed the family's or the teacher's check. */
export function respuestaImagen(png: Buffer): Response {
  return new Response(new Uint8Array(png), {
    headers: { "content-type": "image/png", "cache-control": "private, max-age=3600", "x-content-type-options": "nosniff" },
  });
}
