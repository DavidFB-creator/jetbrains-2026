import { connection } from "next/server";
import { imagenDe, respuestaImagen } from "@/lib/diario/servidor";
import { parseId } from "@/lib/tutorias/peticion";
import { jsonErrorT } from "@/lib/i18n/servidor";

/** GET /api/clase/diario/[id]/imagen → the PNG (image/png). The teacher's: proxy.ts asks for the code. */
export async function GET(_request: Request, ctx: RouteContext<"/api/clase/diario/[id]/imagen">) {
  // Outside the try: during the build this promise rejects on purpose so Next
  // marks the route as dynamic. The catch below must not swallow that rejection.
  await connection();
  const id = parseId((await ctx.params).id);
  if (id === null) return jsonErrorT("profesor.api.idEntrada", 400);
  try {
    const png = await imagenDe(id);
    return png ? respuestaImagen(png) : jsonErrorT("profesor.api.entradaNoExiste", 404);
  } catch (e) {
    console.error("GET /api/clase/diario/[id]/imagen", e);
    return jsonErrorT("profesor.api.imagen", 500);
  }
}
