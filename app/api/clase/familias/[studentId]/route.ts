import { FAMILY_LOGIN_PATH } from "@/lib/familia/acceso";
import { createFamilyCode, revokeFamilyCode } from "@/lib/familia/servidor";
import { jsonError, UUID } from "@/lib/tutorias/peticion";

type Ctx = RouteContext<"/api/clase/familias/[studentId]">;
const BAD_ID = "El identificador del alumno no es válido.";
const NOT_FOUND = "Ese alumno no existe.";

/**
 * POST /api/clase/familias/[studentId] → { code, url }: a new family code, revoking the previous
 * one. The only time the code is seen: only its hash is kept.
 */
export async function POST(_request: Request, ctx: Ctx) {
  const { studentId } = await ctx.params;
  if (!UUID.test(studentId)) return jsonError(BAD_ID, 400);
  try {
    const code = await createFamilyCode(studentId);
    if (!code) return jsonError(NOT_FOUND, 404);
    const url = `${FAMILY_LOGIN_PATH}?codigo=${code}`;
    return Response.json({ code, url }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error("POST /api/clase/familias/[studentId]", e);
    return jsonError("No se ha podido crear el código de la familia.", 500);
  }
}

/** DELETE /api/clase/familias/[studentId] → { ok: true }: revokes the code, and the family's cookie with it. */
export async function DELETE(_request: Request, ctx: Ctx) {
  const { studentId } = await ctx.params;
  if (!UUID.test(studentId)) return jsonError(BAD_ID, 400);
  try {
    if (!(await revokeFamilyCode(studentId))) return jsonError(NOT_FOUND, 404);
    return Response.json({ ok: true });
  } catch (e) {
    console.error("DELETE /api/clase/familias/[studentId]", e);
    return jsonError("No se ha podido revocar el código de la familia.", 500);
  }
}
