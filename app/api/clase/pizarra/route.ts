import { MAX_BYTES, whiteboardBodySchema } from "@/components/pizarra/trazos";
import { saveWhiteboard } from "@/app/api/pizarra/datos";
import { jsonErrorT } from "@/lib/i18n/servidor";

const TOO_BIG = "profesor.api.pizarraLlena";

/**
 * PUT /api/clase/pizarra { strokes, shared } → { ok: true, updatedAt } (#201).
 * Only the teacher: proxy.ts asks for the teacher code on /api/clase/**.
 */
export async function PUT(request: Request) {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES) return jsonErrorT(TOO_BIG, 413);
  let text: string;
  try {
    text = await request.text();
  } catch {
    return jsonErrorT("profesor.api.pizarraIlegible", 400);
  }
  if (Buffer.byteLength(text) > MAX_BYTES) return jsonErrorT(TOO_BIG, 413);

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return jsonErrorT("profesor.api.pizarraJson", 400);
  }
  const parsed = whiteboardBodySchema.safeParse(raw);
  if (!parsed.success) return jsonErrorT("profesor.api.pizarraFormato", 400);

  try {
    const updatedAt = await saveWhiteboard(parsed.data);
    return Response.json({ ok: true, updatedAt: updatedAt.toISOString() });
  } catch (e) {
    console.error("PUT /api/clase/pizarra", e);
    return jsonErrorT("profesor.api.guardarPizarra", 500);
  }
}
