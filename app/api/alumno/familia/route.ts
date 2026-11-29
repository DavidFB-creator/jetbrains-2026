import { FAMILY_LOGIN_PATH } from "@/lib/familia/acceso";
import { createFamilyCode } from "@/lib/familia/servidor";
import { idiomaDeCookies } from "@/lib/i18n/idiomas";
import { tDe } from "@/lib/i18n/traducir";
import { getStudentId } from "@/lib/session";
import { jsonError } from "@/lib/tutorias/peticion";
import { studentExists } from "@/lib/tutorias/servidor";

/**
 * POST /api/alumno/familia → { code, path }: the student makes the personal link for their family.
 * Opening it signs the family in, tied to this student and nobody else (no names to type, so two
 * students called the same are never mixed up). A new one revokes the previous one, like the
 * teacher's (#198). Only the student of the cookie, for themselves; the code is only seen now.
 */
export async function POST(request: Request) {
  const t = tDe(idiomaDeCookies(request.headers.get("cookie")));
  try {
    const studentId = await getStudentId();
    if (!studentId || !(await studentExists(studentId))) return jsonError(t("alumno.api.hayQueEntrar"), 401);
    const code = await createFamilyCode(studentId);
    if (!code) return jsonError(t("alumno.api.hayQueEntrar"), 401);
    return Response.json({ code, path: `${FAMILY_LOGIN_PATH}?codigo=${code}` }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error("POST /api/alumno/familia", e);
    return jsonError(t("alumno.familia.error"), 500);
  }
}
