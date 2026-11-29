import { connection } from "next/server";
import { z } from "zod";
import {
  EmptyGroupError,
  getTeachingStatus,
  markExplained,
  unmarkExplained,
} from "@/lib/clase/explicado-servidor";
import { MISCONCEPTION_IDS } from "@/lib/types";
import { jsonErrorT } from "@/lib/i18n/servidor";
import type { Clave } from "@/lib/i18n/tipos";

const bodySchema = z.object({ category: z.enum(MISCONCEPTION_IDS) });
async function readCategory(request: Request) {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return null;
  }
  const parsed = bodySchema.safeParse(raw);
  return parsed.success ? parsed.data.category : null;
}

/** GET /api/clase/explicado → { marks: [{ category, explainedAt, explanation, total, solved }] } */
export async function GET() {
  // Outside the try: during the build this promise rejects on purpose so Next
  // marks the route as dynamic. The catch below must not swallow that rejection.
  await connection();
  try {
    return Response.json({ marks: await getTeachingStatus() });
  } catch (e) {
    console.error("GET /api/clase/explicado", e);
    return jsonErrorT("profesor.api.explicado", 500);
  }
}

/** POST /api/clase/explicado { category } → { ok: true }. «Lo he explicado», now. */
export async function POST(request: Request) {
  const category = await readCategory(request);
  if (!category) return jsonErrorT("profesor.api.faltaError", 400);
  try {
    await markExplained(category);
    return Response.json({ ok: true });
  } catch (e) {
    if (e instanceof EmptyGroupError) return jsonErrorT(e.message as Clave, 409);
    console.error("POST /api/clase/explicado", e);
    return jsonErrorT("profesor.api.guardarExplicado", 500);
  }
}

/** DELETE /api/clase/explicado { category } → { ok: true }. Undoes the mark. */
export async function DELETE(request: Request) {
  const category = await readCategory(request);
  if (!category) return jsonErrorT("profesor.api.faltaError", 400);
  if (!(await unmarkExplained(category))) return jsonErrorT("profesor.api.noMarcado", 404);
  return Response.json({ ok: true });
}
