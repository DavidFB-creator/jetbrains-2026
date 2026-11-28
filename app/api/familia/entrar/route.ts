import { z } from "zod";
import {
  FAMILY_LIMIT_KEY,
  familyCookieHeader,
  familyLimiter,
  familyToken,
  normalizeFamilyCode,
} from "@/lib/familia/acceso";
import { findActiveAccess } from "@/lib/familia/servidor";
import { jsonError, readBody } from "@/lib/tutorias/peticion";

const EMPTY = "Escribe el código de la familia.";
const bodySchema = z.object({ codigo: z.string({ error: EMPTY }).trim().min(1, EMPTY).max(64, EMPTY) }, { error: EMPTY });

/**
 * POST /api/familia/entrar { codigo } → { ok: true } + the `familia` cookie (30 days).
 * 401 if the code is not an active one; 429 after 10 wrong codes in a minute among all
 * families, in a counter of its own (the teacher's door stays open).
 */
export async function POST(request: Request) {
  const now = Date.now();
  const wait = familyLimiter.retryAfter(FAMILY_LIMIT_KEY, now);
  if (wait > 0) {
    return jsonError(`Demasiados intentos con un código incorrecto. Espera ${wait} s y vuelve a probar.`, 429, {
      "retry-after": String(wait),
    });
  }

  const body = await readBody(request, bodySchema, EMPTY);
  if (!body.ok) return jsonError(body.error, 400);

  const code = normalizeFamilyCode(body.data.codigo);
  try {
    const access = code ? await findActiveAccess(code) : null;
    if (!access) {
      familyLimiter.fail(FAMILY_LIMIT_KEY, now);
      return jsonError("Ese código no vale. Puede que esté mal copiado o que el profe haya hecho uno nuevo.", 401);
    }
    const res = Response.json({ ok: true });
    res.headers.append("set-cookie", familyCookieHeader(familyToken(access, now)));
    return res;
  } catch (e) {
    console.error("POST /api/familia/entrar", e);
    return jsonError("No se ha podido comprobar el código. Inténtalo otra vez.", 500);
  }
}
