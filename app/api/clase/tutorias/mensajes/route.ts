import { connection } from "next/server";
import { jsonError } from "@/lib/tutorias/peticion";
import { listInbox } from "@/lib/tutorias/servidor";

/**
 * GET /api/clase/tutorias/mensajes →
 * { messages: [{ id, studentId, studentName, from, body, createdAt, readAt, reply, repliedAt }] },
 * the unread ones first and then the newest.
 */
export async function GET() {
  // Outside the try: during the build this promise rejects on purpose so Next
  // marks the route as dynamic. The catch below must not swallow that rejection.
  await connection();
  try {
    return Response.json({ messages: await listInbox() });
  } catch (e) {
    console.error("GET /api/clase/tutorias/mensajes", e);
    return jsonError("No se han podido cargar los mensajes.", 500);
  }
}
