import { connection } from "next/server";
import { z } from "zod";
import { familyFromRequest } from "@/lib/familia/servidor";
import { getStudentId } from "@/lib/session";
import { jsonErrorT, readBody } from "@/lib/tutorias/peticion";
import { listOwnMessages, markRepliesRead, sendMessage, studentExists, type Sender } from "@/lib/tutorias/servidor";
import type { Clave } from "@/lib/i18n/tipos";
import { idiomaContenido } from "@/lib/i18n/servidor";

const EMPTY = "profesor.api.escribeMensaje";
const bodySchema = z.object(
  {
    body: z
      .string({ error: EMPTY })
      .trim()
      .min(1, EMPTY)
      .max(500, "profesor.api.mensajeLargo"),
  },
  { error: EMPTY },
);

/**
 * Who is writing: a family (signed `familia` cookie) or a student (`studentId` cookie). With both
 * in the same browser, the family: its cookie needs a code, and the student's is just an id.
 */
async function whoIsWriting(request: Request): Promise<{ studentId: string; from: Sender } | null> {
  const family = await familyFromRequest(request);
  if (family) return { studentId: family.studentId, from: "familia" };
  const studentId = await getStudentId();
  if (studentId && (await studentExists(studentId))) return { studentId, from: "alumno" };
  return null;
}

const NO_ONE = "profesor.api.nadie";

/**
 * POST /api/tutorias/mensajes { body } → { id }. Only within office hours (409 outside, with
 * the timetable), and at most 5 an hour for each student and for each family (429).
 */
export async function POST(request: Request) {
  try {
    const who = await whoIsWriting(request);
    if (!who) return jsonErrorT(NO_ONE, 401);
    const body = await readBody(request, bodySchema, EMPTY);
    if (!body.ok) return jsonErrorT(body.error as Clave, 400);
    const result = await sendMessage({ ...who, body: body.data.body, idioma: await idiomaContenido() });
    if (!result.ok) return jsonErrorT(result.error as Clave, result.status);
    return Response.json({ id: result.id });
  } catch (e) {
    console.error("POST /api/tutorias/mensajes", e);
    return jsonErrorT("profesor.api.enviarMensaje", 500);
  }
}

/**
 * GET /api/tutorias/mensajes → { messages: [{ id, body, createdAt, readAt, reply, repliedAt }] }.
 * Only this student's, and only from the same sender: a student never reads their family's.
 */
export async function GET(request: Request) {
  // Outside the try: during the build this promise rejects on purpose so Next
  // marks the route as dynamic. The catch below must not swallow that rejection.
  await connection();
  try {
    const who = await whoIsWriting(request);
    if (!who) return jsonErrorT(NO_ONE, 401);
    return Response.json({ messages: await listOwnMessages(who.studentId, who.from) }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error("GET /api/tutorias/mensajes", e);
    return jsonErrorT("profesor.api.mensajes", 500);
  }
}

const vistosSchema = z.object({ vistos: z.array(z.number().int().positive()).max(200) });

/**
 * PATCH /api/tutorias/mensajes { vistos: [ids] } → { marcados } (#346): the student or the family
 * has the conversation in front of them and sees these replies. Only their own messages with a
 * reply count; the teacher then sees the double blue tick.
 */
export async function PATCH(request: Request) {
  try {
    const who = await whoIsWriting(request);
    if (!who) return jsonErrorT(NO_ONE, 401);
    const body = await readBody(request, vistosSchema, "profesor.api.jsonMalo");
    if (!body.ok) return jsonErrorT("profesor.api.jsonMalo", 400);
    return Response.json({ marcados: await markRepliesRead(who.studentId, who.from, body.data.vistos) });
  } catch (e) {
    console.error("PATCH /api/tutorias/mensajes", e);
    return jsonErrorT("profesor.api.mensajes", 500);
  }
}
