import { connection } from "next/server";
import { getStuckWithoutHelp } from "@/lib/clase/atascados-servidor";
import { jsonErrorT } from "@/lib/i18n/servidor";

/** GET /api/clase/atascados → { students: [{ student, exercises: [{ exerciseId, title, stuckSince, diagnosis }] }] }. Read only. */
export async function GET() {
  // Outside the try: during the build this promise rejects on purpose so Next
  // marks the route as dynamic. The catch below must not swallow that rejection.
  await connection();
  try {
    return Response.json({ students: await getStuckWithoutHelp() });
  } catch (error) {
    console.error("GET /api/clase/atascados", error);
    return jsonErrorT("profesor.api.atascados", 500);
  }
}
