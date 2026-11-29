import { connection } from "next/server";
import { leerImagen, MAX_IMAGE_BYTES, textoSchema } from "@/lib/diario/diario";
import { crearEntrada, listarEntradas } from "@/lib/diario/servidor";
import { jsonErrorT } from "@/lib/i18n/servidor";
import type { Clave } from "@/lib/i18n/tipos";

/**
 * GET /api/clase/diario → { entries: [{ id, text, createdAt, imageUrl }] }: what the teacher has
 * sent to the families' class diary (#216), the newest first.
 */
export async function GET() {
  // Outside the try: during the build this promise rejects on purpose so Next
  // marks the route as dynamic. The catch below must not swallow that rejection.
  await connection();
  try {
    const entries = (await listarEntradas(50)).map((e) => ({ ...e, imageUrl: `/api/clase/diario/${e.id}/imagen` }));
    return Response.json({ entries });
  } catch (e) {
    console.error("GET /api/clase/diario", e);
    return jsonErrorT("profesor.api.diario", 500);
  }
}

/**
 * POST /api/clase/diario { text, image } → { id }. `image`: the whiteboard as a PNG (data URL or
 * base64), 1 MB at most (413 if bigger, 400 if it isn't a PNG). `text`: 1–200 characters.
 */
export async function POST(request: Request) {
  // A body much bigger than a 1 MB PNG in base64 isn't even read.
  if (Number(request.headers.get("content-length") ?? 0) > MAX_IMAGE_BYTES * 1.5) return jsonErrorT("profesor.api.imagenGrande", 413);
  let raw: { text?: unknown; image?: unknown } | null;
  try {
    raw = (await request.json()) as typeof raw;
  } catch {
    return jsonErrorT("profesor.api.diarioFormato", 400);
  }
  const text = textoSchema.safeParse(raw?.text);
  if (!text.success) return jsonErrorT((text.error.issues[0]?.message ?? "profesor.api.diarioVacio") as Clave, 400);
  const image = leerImagen(raw?.image);
  if (!image.ok) return jsonErrorT(image.error as Clave, image.status);
  try {
    return Response.json({ id: await crearEntrada(text.data, image.png) });
  } catch (e) {
    console.error("POST /api/clase/diario", e);
    return jsonErrorT("profesor.api.guardarDiario", 500);
  }
}
