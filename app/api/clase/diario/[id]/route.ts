import { borrarEntrada } from "@/lib/diario/servidor";
import { parseId } from "@/lib/tutorias/peticion";

/** DELETE /api/clase/diario/[id] → { ok: true }: the entry is gone for the families too. */
export async function DELETE(_request: Request, ctx: RouteContext<"/api/clase/diario/[id]">) {
  const id = parseId((await ctx.params).id);
  if (id === null) return Response.json({ error: "El identificador de la entrada no es válido." }, { status: 400 });
  try {
    if (!(await borrarEntrada(id))) return Response.json({ error: "Esa entrada no existe." }, { status: 404 });
    return Response.json({ ok: true });
  } catch (e) {
    console.error("DELETE /api/clase/diario/[id]", e);
    return Response.json({ error: "No se ha podido borrar la entrada." }, { status: 500 });
  }
}
