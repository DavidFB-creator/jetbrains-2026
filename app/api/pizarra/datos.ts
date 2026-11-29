import "server-only";
import { eq } from "drizzle-orm";
import { strokesSchema, type Stroke, type WhiteboardBody } from "@/components/pizarra/trazos";
import { db, schema } from "@/lib/db";

// The class has one whiteboard (#201): the row with this id.
const ID = 1;

/**
 * How long the teacher's whiteboard page counts as open after its last sign of life. The page
 * says so every 20 s (and goes quiet at once when it closes); a background tab may slow its
 * timers to about one a minute, hence the margin.
 */
export const PRESENCIA_MS = 90_000;

/** Whether it is shared and when it last changed, without the strokes (cheap: students ask often). */
export async function whiteboardState(): Promise<{ shared: boolean; updatedAt: Date; seenAt: Date | null }> {
  const [row] = await db
    .select({ shared: schema.whiteboards.shared, updatedAt: schema.whiteboards.updatedAt, seenAt: schema.whiteboards.seenAt })
    .from(schema.whiteboards)
    .where(eq(schema.whiteboards.id, ID));
  return row ?? { shared: false, updatedAt: new Date(0), seenAt: null };
}

/** What the students see: shared AND the teacher's whiteboard page is open right now. */
export function isLive(state: { shared: boolean; seenAt: Date | null }, now = Date.now()): boolean {
  return state.shared && state.seenAt !== null && now - state.seenAt.getTime() < PRESENCIA_MS;
}

/** The teacher's whiteboard page is open (true) or has just closed (false). Strokes untouched. */
export async function markPresence(present: boolean): Promise<void> {
  await db
    .update(schema.whiteboards)
    .set({ seenAt: present ? new Date() : null })
    .where(eq(schema.whiteboards.id, ID));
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
  // Saving is also a sign of life: the teacher is on the page.
  const values = { strokes: JSON.stringify(body.strokes), shared: body.shared, updatedAt, seenAt: updatedAt };
  await db
    .insert(schema.whiteboards)
    .values({ id: ID, ...values })
    .onConflictDoUpdate({ target: schema.whiteboards.id, set: values });
  return updatedAt;
}
