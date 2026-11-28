import { jsonError, parseId } from "@/lib/tutorias/peticion";
import { markMessageRead } from "@/lib/tutorias/servidor";

/** POST /api/clase/tutorias/mensajes/[id]/leido → { ok: true }. */
export async function POST(_request: Request, ctx: RouteContext<"/api/clase/tutorias/mensajes/[id]/leido">) {
  const id = parseId((await ctx.params).id);
  if (id === null) return jsonError("El identificador del mensaje no es válido.", 400);
  try {
    if (!(await markMessageRead(id))) return jsonError("Ese mensaje no existe.", 404);
    return Response.json({ ok: true });
  } catch (e) {
    console.error("POST /api/clase/tutorias/mensajes/[id]/leido", e);
    return jsonError("No se ha podido marcar como leído.", 500);
  }
}
