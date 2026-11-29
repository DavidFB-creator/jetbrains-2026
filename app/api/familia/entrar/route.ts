import { z } from "zod";
import {
  FAMILY_LIMIT_KEY,
  familyCookieHeader,
  familyLimiter,
  familyToken,
  matchStudentByName,
  normalizeFamilyCode,
} from "@/lib/familia/acceso";
import { classStudents, demoFamilyAccess, findActiveAccess } from "@/lib/familia/servidor";
import { idiomaDeCookies } from "@/lib/i18n/idiomas";
import { tDe } from "@/lib/i18n/traducir";
import type { T } from "@/lib/i18n/tipos";
import { modoDemo } from "@/lib/profesor/acceso";
import { jsonError, readBody } from "@/lib/tutorias/peticion";

const bodySchema = (t: T) => {
  const empty = t("familia.api.escribeCodigo");
  return z.object({ codigo: z.string({ error: empty }).trim().min(1, empty).max(64, empty) }, { error: empty });
};

/**
 * POST /api/familia/entrar { codigo } → { ok: true } + the `familia` cookie (30 days).
 * 401 if the code is not an active one; 429 after 10 wrong codes in a minute among all
 * families, in a counter of its own (the teacher's door stays open).
 */
export async function POST(request: Request) {
  // In the language of the `idioma` cookie (#265, #272).
  const t = tDe(idiomaDeCookies(request.headers.get("cookie")));
  const now = Date.now();
  const wait = familyLimiter.retryAfter(FAMILY_LIMIT_KEY, now);
  if (wait > 0) {
    return jsonError(t("familia.api.demasiados", { segundos: wait }), 429, { "retry-after": String(wait) });
  }

  // Demo (#285): the student's name instead of the code. The code (the QR) still works.
  if (modoDemo()) {
    const raw: unknown = await request.clone().json().catch(() => null);
    if (raw && typeof raw === "object" && "nombre" in raw) return enterByName(raw.nombre, t, now);
  }

  const body = await readBody(request, bodySchema(t), t("familia.api.escribeCodigo"));
  if (!body.ok) return jsonError(body.error, 400);

  const code = normalizeFamilyCode(body.data.codigo);
  try {
    const access = code ? await findActiveAccess(code) : null;
    if (!access) {
      familyLimiter.fail(FAMILY_LIMIT_KEY, now);
      return jsonError(t("familia.api.codigoNoVale"), 401);
    }
    const res = Response.json({ ok: true });
    res.headers.append("set-cookie", familyCookieHeader(familyToken(access, now)));
    return res;
  } catch (e) {
    console.error("POST /api/familia/entrar", e);
    return jsonError(t("familia.api.noComprueba"), 500);
  }
}

/**
 * MODO_DEMO (#285): POST { nombre } → the cookie of that student's family, made from their active
 * access (or a new one). 401 if no student has that name, 409 if more than one does; the wrong
 * ones count in the same limiter as wrong codes.
 */
async function enterByName(nombre: unknown, t: T, now: number) {
  if (typeof nombre !== "string" || !nombre.trim() || nombre.length > 80) return jsonError(t("familia.api.escribeNombre"), 400);
  try {
    const match = matchStudentByName(nombre, await classStudents());
    if (match.kind === "many") return jsonError(t("familia.api.nombreRepetido"), 409);
    const access = match.kind === "one" ? await demoFamilyAccess(match.student.id, new Date(now)) : null;
    if (!access) {
      familyLimiter.fail(FAMILY_LIMIT_KEY, now);
      return jsonError(t("familia.api.nombreNoVale"), 401);
    }
    const res = Response.json({ ok: true });
    res.headers.append("set-cookie", familyCookieHeader(familyToken(access, now)));
    return res;
  } catch (e) {
    console.error("POST /api/familia/entrar (nombre)", e);
    return jsonError(t("familia.api.noComprueba"), 500);
  }
}
