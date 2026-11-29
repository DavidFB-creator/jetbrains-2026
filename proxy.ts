// Teacher code (#159): /profesor/** and /api/clase/** only with the teacher's cookie (or, for
// the scripts, the code in the x-profesor-codigo header). The student's pages and routes, and
// /api/salud, are not matched and stay open.
// Demo (#285): with MODO_DEMO=1 the teacher gets the cookie without typing the code (see below).
// Families (#198): /familia/** and /api/familia/** only with the `familia` cookie.
import { NextResponse, type NextRequest } from "next/server";
import { FAMILIA_COOKIE, FAMILY_LOGIN_PATH, parseFamilyToken } from "@/lib/familia/acceso";
import { idiomaDeCookies } from "@/lib/i18n/idiomas";
import { tDe } from "@/lib/i18n/traducir";
import {
  attemptLimiter,
  checkAccess,
  LIMIT_KEY,
  modoDemo,
  profesorCode,
  sessionCookie,
  sessionToken,
  teacherNextPath,
} from "@/lib/profesor/acceso";

export const LOGIN_PATH = "/profesor/entrar";

/** t() in the language of the request's `idioma` cookie (#265): these errors are shared by every route. */
const tDeRequest = (request: NextRequest) => tDe(idiomaDeCookies(request.headers.get("cookie")));

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (pathname === "/familia" || pathname.startsWith("/familia/") || pathname.startsWith("/api/familia/")) {
    return familyProxy(request);
  }
  const now = Date.now();
  if (pathname === LOGIN_PATH) {
    if (!modoDemo()) return NextResponse.next();
    // Demo (#285): no code to type. The door gives the cookie and goes where the teacher was going.
    const res = NextResponse.redirect(new URL(teacherNextPath(request.nextUrl.searchParams.get("siguiente")), request.url));
    res.cookies.set(sessionCookie(sessionToken(profesorCode(), now)));
    return res;
  }

  const access = checkAccess(request, now);
  if (access === "cookie" || access === "header") return NextResponse.next();

  // Demo (#285): a teacher page without the cookie opens and gets it. The API still asks for it
  // (the page has just given it), and the scripts keep sending the code in the header.
  if (modoDemo() && !pathname.startsWith("/api/")) {
    const res = NextResponse.next();
    res.cookies.set(sessionCookie(sessionToken(profesorCode(), now)));
    return res;
  }

  if (access === "blocked") {
    const wait = attemptLimiter.retryAfter(LIMIT_KEY, now);
    return NextResponse.json(
      { error: tDeRequest(request)("errores.demasiadosIntentos", { segundos: wait }) },
      { status: 429, headers: { "retry-after": String(wait) } },
    );
  }
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: tDeRequest(request)("errores.faltaProfesor") }, { status: 401 });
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
    return NextResponse.json({ error: tDeRequest(request)("errores.faltaFamilia") }, { status: 401 });
  }
  const login = new URL(FAMILY_LOGIN_PATH, request.url);
  login.searchParams.set("siguiente", `${pathname}${search}`);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/profesor", "/profesor/:path*", "/api/clase/:path*", "/familia", "/familia/:path*", "/api/familia/:path*"],
};
