import { connection } from "next/server";
import { raisedHands } from "@/lib/clase/manos-servidor";
import { jsonErrorT } from "@/lib/i18n/servidor";

/** GET /api/clase/manos → { hands: [{ studentId, name, since }] }: the raised hands, the oldest first (#219). */
export async function GET() {
  // Outside the try: during the build this promise rejects on purpose so Next
  // marks the route as dynamic. The catch below must not swallow that rejection.
  await connection();
  try {
    return Response.json({ hands: await raisedHands() }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error("GET /api/clase/manos", e);
    return jsonErrorT("profesor.api.manos", 500);
  }
}
