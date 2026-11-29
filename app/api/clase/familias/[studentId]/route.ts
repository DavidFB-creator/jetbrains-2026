import { FAMILY_LOGIN_PATH } from "@/lib/familia/acceso";
import { createFamilyCode, revokeFamilyCode } from "@/lib/familia/servidor";
import { jsonErrorT, UUID } from "@/lib/tutorias/peticion";

type Ctx = RouteContext<"/api/clase/familias/[studentId]">;
const BAD_ID = "profesor.api.idAlumno";
const NOT_FOUND = "profesor.api.alumnoNoExiste";

/**
 * POST /api/clase/familias/[studentId] → { code, url }: a new family code, revoking the previous
 * one. The only time the code is seen: only its hash is kept.
 */
export async function POST(_request: Request, ctx: Ctx) {
  const { studentId } = await ctx.params;
  if (!UUID.test(studentId)) return jsonErrorT(BAD_ID, 400);
  try {
    const code = await createFamilyCode(studentId);
    if (!code) return jsonErrorT(NOT_FOUND, 404);
    const url = `${FAMILY_LOGIN_PATH}?codigo=${code}`;
    return Response.json({ code, url }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error("POST /api/clase/familias/[studentId]", e);
    return jsonErrorT("profesor.api.crearCodigo", 500);
  }
}

/** DELETE /api/clase/familias/[studentId] → { ok: true }: revokes the code, and the family's cookie with it. */
export async function DELETE(_request: Request, ctx: Ctx) {
  const { studentId } = await ctx.params;
  if (!UUID.test(studentId)) return jsonErrorT(BAD_ID, 400);
  try {
    if (!(await revokeFamilyCode(studentId))) return jsonErrorT(NOT_FOUND, 404);
    return Response.json({ ok: true });
  } catch (e) {
    console.error("DELETE /api/clase/familias/[studentId]", e);
    return jsonErrorT("profesor.api.revocarCodigo", 500);
  }
}
