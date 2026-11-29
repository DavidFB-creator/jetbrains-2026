import { connection } from "next/server";
import { CLEAR_FAMILY_COOKIE } from "@/lib/familia/acceso";
import { familyFromRequest, getFamilySummary } from "@/lib/familia/servidor";
import { idiomaDeCookies } from "@/lib/i18n/idiomas";
import { tDe } from "@/lib/i18n/traducir";
import { jsonError } from "@/lib/tutorias/peticion";

/**
 * GET /api/familia/resumen → { student: { name }, solved, working, lastActivity, officeHours }.
 * The student is always the one in the signed cookie: ids in the URL are ignored. Never the
 * diagnosis, the solution, the hints or the student's code, nor other students (lib/familia/resumen.ts).
 */
export async function GET(request: Request) {
  // Outside the try: during the build this promise rejects on purpose so Next
  // marks the route as dynamic. The catch below must not swallow that rejection.
  await connection();
  // In the language of the `idioma` cookie (#265, #272).
  const t = tDe(idiomaDeCookies(request.headers.get("cookie")));
  try {
    const family = await familyFromRequest(request);
    const summary = family ? await getFamilySummary(family.studentId) : null;
    if (!summary) {
      // A revoked code or a forged cookie: out, and the cookie goes.
      return jsonError(t("familia.api.caducado"), 401, { "set-cookie": CLEAR_FAMILY_COOKIE });
    }
    return Response.json(summary, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error("GET /api/familia/resumen", e);
    return jsonError(t("familia.api.noResumen"), 500);
  }
}
