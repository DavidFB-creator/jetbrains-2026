import { z } from "zod";
import { jsonError, parseId, readBody } from "@/lib/tutorias/peticion";
import { replyToMessage } from "@/lib/tutorias/servidor";

const EMPTY = "Escribe la respuesta.";
const bodySchema = z.object(
  {
    reply: z
      .string({ error: EMPTY })
      .trim()
      .min(1, EMPTY)
      .max(1000, "La respuesta puede tener como mucho 1000 caracteres."),
  },
  { error: EMPTY },
);

/** POST /api/clase/tutorias/mensajes/[id]/respuesta { reply } → { ok: true }. Also marks it as read. */
export async function POST(request: Request, ctx: RouteContext<"/api/clase/tutorias/mensajes/[id]/respuesta">) {
  const id = parseId((await ctx.params).id);
  if (id === null) return jsonError("El identificador del mensaje no es válido.", 400);
  const body = await readBody(request, bodySchema, EMPTY);
  if (!body.ok) return jsonError(body.error, 400);
  try {
    if (!(await replyToMessage(id, body.data.reply))) return jsonError("Ese mensaje no existe.", 404);
    return Response.json({ ok: true });
  } catch (e) {
    console.error("POST /api/clase/tutorias/mensajes/[id]/respuesta", e);
    return jsonError("No se ha podido guardar la respuesta.", 500);
  }
}
