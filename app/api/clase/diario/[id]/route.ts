import { borrarEntrada } from "@/lib/diario/servidor";
import { parseId } from "@/lib/tutorias/peticion";
import { jsonErrorT } from "@/lib/i18n/servidor";

/** DELETE /api/clase/diario/[id] → { ok: true }: the entry is gone for the families too. */
export async function DELETE(_request: Request, ctx: RouteContext<"/api/clase/diario/[id]">) {
  const id = parseId((await ctx.params).id);
  if (id === null) return jsonErrorT("profesor.api.idEntrada", 400);
  try {
    if (!(await borrarEntrada(id))) return jsonErrorT("profesor.api.entradaNoExiste", 404);
    return Response.json({ ok: true });
  } catch (e) {
    console.error("DELETE /api/clase/diario/[id]", e);
    return jsonErrorT("profesor.api.borrarEntrada", 500);
  }
}
