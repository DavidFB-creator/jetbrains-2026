// Teacher code (#159): /profesor/** and /api/clase/** only with the teacher's cookie (or, for
// the scripts, the code in the x-profesor-codigo header). The student's pages and routes, and
// /api/salud, are not matched and stay open.
import { NextResponse, type NextRequest } from "next/server";
import { attemptLimiter, checkAccess, clientKey } from "@/lib/profesor/acceso";

export const LOGIN_PATH = "/profesor/entrar";

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (pathname === LOGIN_PATH) return NextResponse.next();

  const now = Date.now();
  const access = checkAccess(request, now);
  if (access === "cookie" || access === "header") return NextResponse.next();

  if (access === "blocked") {
    const wait = attemptLimiter.retryAfter(clientKey(request.headers), now);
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

export const config = {
  matcher: ["/profesor", "/profesor/:path*", "/api/clase/:path*"],
};
