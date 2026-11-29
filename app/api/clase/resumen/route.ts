import { connection } from "next/server";
import { getClassSummary } from "@/lib/clase/resumen-servidor";
import { jsonErrorT } from "@/lib/i18n/servidor";

/** GET /api/clase/resumen → { students, exercises, solved, needsSupport, ahead, errors, perStudent, plan }. Read only. */
export async function GET() {
  // Outside the try: during the build this promise rejects on purpose so Next
  // marks the route as dynamic. The catch below must not swallow that rejection.
  await connection();
  try {
    return Response.json(await getClassSummary());
  } catch (error) {
    console.error("GET /api/clase/resumen", error);
    return jsonErrorT("profesor.api.resumen", 500);
  }
}
