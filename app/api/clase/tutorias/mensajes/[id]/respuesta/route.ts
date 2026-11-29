import { z } from "zod";
import { jsonErrorT, parseId, readBody } from "@/lib/tutorias/peticion";
import { replyToMessage } from "@/lib/tutorias/servidor";
import type { Clave } from "@/lib/i18n/tipos";

const EMPTY = "profesor.api.escribeRespuesta";
const bodySchema = z.object(
  {
    reply: z
      .string({ error: EMPTY })
      .trim()
      .min(1, EMPTY)
      .max(1000, "profesor.api.respuestaLarga"),
  },
  { error: EMPTY },
);

/** POST /api/clase/tutorias/mensajes/[id]/respuesta { reply } → { ok: true }. Also marks it as read. */
export async function POST(request: Request, ctx: RouteContext<"/api/clase/tutorias/mensajes/[id]/respuesta">) {
  const id = parseId((await ctx.params).id);
  if (id === null) return jsonErrorT("profesor.api.idMensaje", 400);
  const body = await readBody(request, bodySchema, EMPTY);
  if (!body.ok) return jsonErrorT(body.error as Clave, 400);
  try {
    if (!(await replyToMessage(id, body.data.reply))) return jsonErrorT("profesor.api.mensajeNoExiste", 404);
    return Response.json({ ok: true });
  } catch (e) {
    console.error("POST /api/clase/tutorias/mensajes/[id]/respuesta", e);
    return jsonErrorT("profesor.api.guardarRespuesta", 500);
  }
}
