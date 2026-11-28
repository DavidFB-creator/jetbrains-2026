import { MAX_BYTES, whiteboardBodySchema } from "@/components/pizarra/trazos";
import { saveWhiteboard } from "@/app/api/pizarra/datos";

const error = (message: string, status: number) => Response.json({ error: message }, { status });
const TOO_BIG = "La pizarra está demasiado llena para guardarla. Borra algo y vuelve a probar.";

/**
 * PUT /api/clase/pizarra { strokes, shared } → { ok: true, updatedAt } (#201).
 * Only the teacher: proxy.ts asks for the teacher code on /api/clase/**.
 */
export async function PUT(request: Request) {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES) return error(TOO_BIG, 413);
  let text: string;
  try {
    text = await request.text();
  } catch {
    return error("No he podido leer la pizarra que has enviado.", 400);
  }
  if (Buffer.byteLength(text) > MAX_BYTES) return error(TOO_BIG, 413);

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return error("La pizarra no es un JSON válido.", 400);
  }
  const parsed = whiteboardBodySchema.safeParse(raw);
  if (!parsed.success) return error("La pizarra no tiene el formato esperado ({ strokes, shared }).", 400);

  try {
    const updatedAt = await saveWhiteboard(parsed.data);
    return Response.json({ ok: true, updatedAt: updatedAt.toISOString() });
  } catch (e) {
    console.error("PUT /api/clase/pizarra", e);
    return error("No se ha podido guardar la pizarra.", 500);
  }
}
