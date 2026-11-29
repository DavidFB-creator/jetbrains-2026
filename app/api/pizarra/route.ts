import { connection } from "next/server";
import { whiteboardState, whiteboardStrokesJson } from "./datos";
import { jsonErrorT } from "@/lib/i18n/servidor";

const HEADERS = { "content-type": "application/json", "cache-control": "no-store" };

/**
 * GET /api/pizarra → { shared: false } or { shared: true, updatedAt, strokes } (#201).
 * Open to the students. Without sharing, never the strokes. They ask every 2 s, so it
 * answers 304 when nothing changed since their copy (ETag / If-None-Match).
 */
export async function GET(request: Request) {
  // Outside the try: during the build this promise rejects on purpose so Next marks the
  // route as dynamic, and the catch below must not swallow that.
  await connection();
  try {
    const { shared, updatedAt } = await whiteboardState();
    // Not shared: one tag, so the drawing the teacher does meanwhile changes nothing here.
    const etag = shared ? `"s-${updatedAt.getTime()}"` : `"n"`;
    if (request.headers.get("if-none-match") === etag) {
      return new Response(null, { status: 304, headers: { etag, "cache-control": "no-store" } });
    }
    const body = shared
      ? `{"shared":true,"updatedAt":${JSON.stringify(updatedAt.toISOString())},"strokes":${await whiteboardStrokesJson()}}`
      : `{"shared":false}`;
    return new Response(body, { headers: { ...HEADERS, etag } });
  } catch (e) {
    console.error("GET /api/pizarra", e);
    return jsonErrorT("profesor.api.pizarra", 500);
  }
}
