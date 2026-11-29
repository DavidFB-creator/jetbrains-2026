import { connection } from "next/server";
import { familyFromRequest } from "@/lib/familia/servidor";
import { imagenDe, respuestaImagen } from "@/lib/diario/servidor";
import { idiomaDeCookies } from "@/lib/i18n/idiomas";
import { tDe } from "@/lib/i18n/traducir";
import { parseId } from "@/lib/tutorias/peticion";

/** GET /api/familia/diario/[id]/imagen → the PNG (image/png), only with a family's active cookie. */
export async function GET(request: Request, ctx: RouteContext<"/api/familia/diario/[id]/imagen">) {
  // Outside the try: during the build this promise rejects on purpose so Next
  // marks the route as dynamic. The catch below must not swallow that rejection.
  await connection();
  // In the language of the `idioma` cookie (#265, #272).
  const t = tDe(idiomaDeCookies(request.headers.get("cookie")));
  const id = parseId((await ctx.params).id);
  if (id === null) return Response.json({ error: t("familia.api.idInvalido") }, { status: 400 });
  try {
    if (!(await familyFromRequest(request))) return Response.json({ error: t("familia.api.hayQueEntrar") }, { status: 401 });
    const png = await imagenDe(id);
    return png ? respuestaImagen(png) : Response.json({ error: t("familia.api.noEntrada") }, { status: 404 });
  } catch (e) {
    console.error("GET /api/familia/diario/[id]/imagen", e);
    return Response.json({ error: t("familia.api.noImagen") }, { status: 500 });
  }
}
