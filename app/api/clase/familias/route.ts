import { connection } from "next/server";
import { listFamilyAccess } from "@/lib/familia/servidor";
import { jsonError } from "@/lib/tutorias/peticion";

/**
 * GET /api/clase/familias → { students: [{ id, name, hasActiveCode, createdAt }] }.
 * `createdAt`: when the active family code was made (null without one). Never the code.
 */
export async function GET() {
  // Outside the try: during the build this promise rejects on purpose so Next
  // marks the route as dynamic. The catch below must not swallow that rejection.
  await connection();
  try {
    return Response.json({ students: await listFamilyAccess() });
  } catch (e) {
    console.error("GET /api/clase/familias", e);
    return jsonError("No se han podido cargar los códigos de las familias.", 500);
  }
}
