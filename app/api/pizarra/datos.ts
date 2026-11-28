import "server-only";
import { eq } from "drizzle-orm";
import { strokesSchema, type Stroke, type WhiteboardBody } from "@/components/pizarra/trazos";
import { db, schema } from "@/lib/db";

// The class has one whiteboard (#201): the row with this id.
const ID = 1;

/** Whether it is shared and when it last changed, without the strokes (cheap: students ask often). */
export async function whiteboardState(): Promise<{ shared: boolean; updatedAt: Date }> {
  const [row] = await db
    .select({ shared: schema.whiteboards.shared, updatedAt: schema.whiteboards.updatedAt })
    .from(schema.whiteboards)
    .where(eq(schema.whiteboards.id, ID));
  return row ?? { shared: false, updatedAt: new Date(0) };
}

/** The strokes as saved: JSON text, ready to send. */
export async function whiteboardStrokesJson(): Promise<string> {
  const [row] = await db
    .select({ strokes: schema.whiteboards.strokes })
    .from(schema.whiteboards)
    .where(eq(schema.whiteboards.id, ID));
  return row?.strokes ?? "[]";
}

/** The whole whiteboard, for the teacher's page. Anything that no longer validates is dropped. */
export async function loadWhiteboard(): Promise<{ strokes: Stroke[]; shared: boolean }> {
  const [{ shared }, json] = await Promise.all([whiteboardState(), whiteboardStrokesJson()]);
  const parsed = strokesSchema.safeParse(JSON.parse(json));
  return { strokes: parsed.success ? parsed.data : [], shared };
}

/** Replaces the whiteboard (already validated). Returns when it changed. */
export async function saveWhiteboard(body: WhiteboardBody): Promise<Date> {
  const updatedAt = new Date();
  const values = { strokes: JSON.stringify(body.strokes), shared: body.shared, updatedAt };
  await db
    .insert(schema.whiteboards)
    .values({ id: ID, ...values })
    .onConflictDoUpdate({ target: schema.whiteboards.id, set: values });
  return updatedAt;
}
