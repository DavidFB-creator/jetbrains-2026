// Teacher code (#159): /profesor/** and /api/clase/** only with the teacher's cookie (or, for
// the scripts, the code in the x-profesor-codigo header). The student's pages and routes, and
// /api/salud, are not matched and stay open.
// Families (#198): /familia/** and /api/familia/** only with the `familia` cookie.
import { NextResponse, type NextRequest } from "next/server";
import { FAMILIA_COOKIE, FAMILY_LOGIN_PATH, parseFamilyToken } from "@/lib/familia/acceso";
import { attemptLimiter, checkAccess, LIMIT_KEY } from "@/lib/profesor/acceso";

export const LOGIN_PATH = "/profesor/entrar";

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (pathname === "/familia" || pathname.startsWith("/familia/") || pathname.startsWith("/api/familia/")) {
    return familyProxy(request);
  }
  if (pathname === LOGIN_PATH) return NextResponse.next();

  const now = Date.now();
  const access = checkAccess(request, now);
  if (access === "cookie" || access === "header") return NextResponse.next();

  if (access === "blocked") {
    const wait = attemptLimiter.retryAfter(LIMIT_KEY, now);
    return NextResponse.json(
      { error: `Demasiados intentos con un código incorrecto. Espera ${wait} s y vuelve a probar.` },
      { status: 429, headers: { "retry-after": String(wait) } },
    );
  }
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Hace falta el código de profesor. Entra en /profesor/entrar." }, { status: 401 });
  }
  const login = new URL(LOGIN_PATH, request.url);
  login.searchParams.set("siguiente", `${pathname}${search}`);
  return NextResponse.redirect(login);
}

/**
 * The family's pages and API ask for a well-formed, unexpired `familia` cookie; the page and the
 * door to enter (/familia/entrar, POST /api/familia/entrar) are open. The signature and whether the
 * code was revoked need the database: every family route checks them (familyFromRequest), and it
 * is the only way to know which student the family is. The teacher's cookie doesn't open this.
 */
function familyProxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (pathname === FAMILY_LOGIN_PATH || pathname === "/api/familia/entrar") return NextResponse.next();
  if (parseFamilyToken(request.cookies.get(FAMILIA_COOKIE)?.value, Date.now())) return NextResponse.next();
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Hace falta el código de la familia. Entra en /familia/entrar." }, { status: 401 });
  }
  const login = new URL(FAMILY_LOGIN_PATH, request.url);
  login.searchParams.set("siguiente", `${pathname}${search}`);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/profesor", "/profesor/:path*", "/api/clase/:path*", "/familia", "/familia/:path*", "/api/familia/:path*"],
};
