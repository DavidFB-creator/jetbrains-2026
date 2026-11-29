import { z } from "zod";
import { attemptLimiter, LIMIT_KEY, profesorCode, sameSecret, sessionCookie, sessionToken } from "@/lib/profesor/acceso";
import { jsonErrorT } from "@/lib/i18n/servidor";

const bodySchema = z.object({ codigo: z.string().trim().min(1).max(32) });

/**
 * POST /api/profesor/entrar { codigo } → { ok: true } + the teacher's cookie (12 h).
 * 401 with a wrong code; 429 after 5 wrong codes in a minute among all clients (R1-2 of #171).
 */
export async function POST(request: Request) {
  const key = LIMIT_KEY;
  const now = Date.now();
  const wait = attemptLimiter.retryAfter(key, now);
  if (wait > 0) {
    return Response.json(
      { error: `Demasiados intentos con un código incorrecto. Espera ${wait} s y vuelve a probar.` },
      { status: 429, headers: { "retry-after": String(wait) } },
    );
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    raw = null;
  }
  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) return jsonErrorT("profesor.api.escribeCodigo", 400);

  const code = profesorCode();
  if (!sameSecret(parsed.data.codigo, code)) {
    attemptLimiter.fail(key, now);
    return jsonErrorT("profesor.api.codigoMalo", 401);
  }
  attemptLimiter.reset(key);
  const res = Response.json({ ok: true });
  const cookie = sessionCookie(sessionToken(code, now));
  res.headers.append(
    "set-cookie",
    `${cookie.name}=${cookie.value}; Path=${cookie.path}; Max-Age=${cookie.maxAge}; HttpOnly; SameSite=Lax`,
  );
  return res;
}
