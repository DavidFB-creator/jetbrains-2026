import { connection } from "next/server";
import { getClassMood } from "@/lib/clase/animo-servidor";

/**
 * GET /api/clase/animo → { resumen: { genial: n, …, cansado: n }, alumnos: [{ id, name, mood, note, createdAt }] }
 * «¿Cómo os ha ido?» (#218): each student's latest answer in the last 2 hours. The teacher's
 * (proxy.ts asks for the teacher code on /api/clase/**).
 */
export async function GET() {
  // Outside the try: during the build this promise rejects on purpose so Next
  // marks the route as dynamic. The catch below must not swallow that rejection.
  await connection();
  try {
    return Response.json(await getClassMood(), { headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error("GET /api/clase/animo", e);
    return Response.json({ error: "No se ha podido cargar el ánimo de la clase." }, { status: 500 });
  }
}
