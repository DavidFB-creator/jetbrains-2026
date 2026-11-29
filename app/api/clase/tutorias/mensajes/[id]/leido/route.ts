import { jsonErrorT, parseId } from "@/lib/tutorias/peticion";
import { markMessageRead } from "@/lib/tutorias/servidor";

/** POST /api/clase/tutorias/mensajes/[id]/leido → { ok: true }. */
export async function POST(_request: Request, ctx: RouteContext<"/api/clase/tutorias/mensajes/[id]/leido">) {
  const id = parseId((await ctx.params).id);
  if (id === null) return jsonErrorT("profesor.api.idMensaje", 400);
  try {
    if (!(await markMessageRead(id))) return jsonErrorT("profesor.api.mensajeNoExiste", 404);
    return Response.json({ ok: true });
  } catch (e) {
    console.error("POST /api/clase/tutorias/mensajes/[id]/leido", e);
    return jsonErrorT("profesor.api.marcarLeido", 500);
  }
}
