import { connection } from "next/server";
import { familyFromRequest } from "@/lib/familia/servidor";
import { imagenDe, respuestaImagen } from "@/lib/diario/servidor";
import { parseId } from "@/lib/tutorias/peticion";

/** GET /api/familia/diario/[id]/imagen → the PNG (image/png), only with a family's active cookie. */
export async function GET(request: Request, ctx: RouteContext<"/api/familia/diario/[id]/imagen">) {
  // Outside the try: during the build this promise rejects on purpose so Next
  // marks the route as dynamic. The catch below must not swallow that rejection.
  await connection();
  const id = parseId((await ctx.params).id);
  if (id === null) return Response.json({ error: "El identificador de la entrada no es válido." }, { status: 400 });
  try {
    if (!(await familyFromRequest(request))) return Response.json({ error: "Hace falta el código de la familia." }, { status: 401 });
    const png = await imagenDe(id);
    return png ? respuestaImagen(png) : Response.json({ error: "Esa entrada no existe." }, { status: 404 });
  } catch (e) {
    console.error("GET /api/familia/diario/[id]/imagen", e);
    return Response.json({ error: "No se ha podido cargar la imagen." }, { status: 500 });
  }
}
