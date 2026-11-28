import { connection } from "next/server";
import { getClassSummary } from "@/lib/clase/resumen-servidor";

/** GET /api/clase/resumen → { students, exercises, solved, needsSupport, ahead, errors, perStudent, plan }. Read only. */
export async function GET() {
  // Outside the try: during the build this promise rejects on purpose so Next
  // marks the route as dynamic. The catch below must not swallow that rejection.
  await connection();
  try {
    return Response.json(await getClassSummary());
  } catch (error) {
    console.error("GET /api/clase/resumen", error);
    return Response.json({ error: "No se ha podido cargar el resumen de la clase." }, { status: 500 });
  }
}
