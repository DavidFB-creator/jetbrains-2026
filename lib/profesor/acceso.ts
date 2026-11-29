// Teacher code (#159): the panel /profesor and /api/clase/* need it, so a student on the same
// network can't open a classmate's file (with their answer) or the whole class's errors.
// No accounts: one code per class, from PROFESOR_CODIGO or generated when the server starts.
// Used by proxy.ts, /api/profesor/* and the scripts. No dependencies beyond node:crypto.
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

export const PROFESOR_COOKIE = "profesor";
/** Scripts (seed:clase, demo:preparar, carga, eval) send the code in this header instead of the cookie. */
export const PROFESOR_HEADER = "x-profesor-codigo";
/** The session lasts a school day. */
export const SESSION_MS = 12 * 60 * 60 * 1000;
export const MAX_FAILED_ATTEMPTS = 5;
export const ATTEMPTS_WINDOW_MS = 60 * 1000;

/** A fresh 6-digit code (leading zeros included). */
export function generateCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

// One code for the whole process: proxy.ts and the route handlers run in the same Node.js process.
const store = globalThis as unknown as { radarProfesorCode?: string };

/**
 * PROFESOR_CODIGO from the environment (.env.local), or one generated the first time it is
 * needed and kept until the server stops. The generated one is printed once in the server's log.
 */
export function profesorCode(): string {
  const fromEnv = process.env.PROFESOR_CODIGO?.trim();
  if (fromEnv) return fromEnv;
  if (!store.radarProfesorCode) {
    store.radarProfesorCode = generateCode();
    console.log(
      `Código de profesor: ${store.radarProfesorCode} (generado al arrancar; ponlo en PROFESOR_CODIGO en .env.local para fijarlo).`,
    );
  }
  return store.radarProfesorCode;
}

/** Same length and same bytes, without leaking where they differ through timing. */
export function sameSecret(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

const sign = (code: string, expires: number) => createHmac("sha256", code).update(`profesor.${expires}`).digest("base64url");

/** The cookie's value: until when it is valid, signed with the code (a new code invalidates it). */
export function sessionToken(code: string, now: number): string {
  const expires = now + SESSION_MS;
  return `${expires}.${sign(code, expires)}`;
}

export function validSession(token: string | undefined, code: string, now: number): boolean {
  if (!token) return false;
  const [expiresText, signature, ...rest] = token.split(".");
  const expires = Number(expiresText);
  if (rest.length > 0 || !signature || !Number.isInteger(expires) || expires <= now) return false;
  return sameSecret(signature, sign(code, expires));
}

/** Cookie options: not readable from JavaScript, not sent from other sites, 12 h. */
export const sessionCookie = (token: string) => ({
  name: PROFESOR_COOKIE,
  value: token,
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  maxAge: SESSION_MS / 1000,
});

/**
 * Failed attempts per client, in a sliding window. Only failures count: whoever types the right
 * code at the first try never waits.
 */
export class AttemptLimiter {
  private failures = new Map<string, number[]>();

  constructor(
    private readonly max = MAX_FAILED_ATTEMPTS,
    private readonly windowMs = ATTEMPTS_WINDOW_MS,
  ) {}

  private recent(key: string, now: number): number[] {
    const list = (this.failures.get(key) ?? []).filter((t) => now - t < this.windowMs);
    this.failures.set(key, list);
    return list;
  }

  /** Seconds to wait before trying again, or 0 if this client may try now. */
  retryAfter(key: string, now: number): number {
    const list = this.recent(key, now);
    return list.length >= this.max ? Math.ceil((list[0] + this.windowMs - now) / 1000) : 0;
  }

  fail(key: string, now: number): void {
    this.recent(key, now).push(now);
  }

  reset(key: string): void {
    this.failures.delete(key);
  }

  /** Only for tests: the limiter is one per process. */
  resetAll(): void {
    this.failures.clear();
  }
}

const limiterStore = globalThis as unknown as { radarProfesorLimiter?: AttemptLimiter };
export const attemptLimiter = (limiterStore.radarProfesorLimiter ??= new AttemptLimiter());

/**
 * One limit for everybody (R1-2 of #171). x-forwarded-for and x-real-ip are set by the client
 * itself (Next only fills x-forwarded-for when it is missing), so a per-address limit is skipped
 * by changing the header on each try; and neither the proxy nor the routes get the socket's
 * address. 5 failures a minute among all is plenty for a class: the teacher only mistypes now
 * and then. Someone who tries codes can lock new logins for a minute at a time, but not find
 * the code (10⁶ values at 5 a minute: months), and a teacher already inside keeps the cookie.
 */
export const LIMIT_KEY = "todos";

type TeacherRequest = { headers: Headers; cookies: { get(name: string): { value: string } | undefined } };

/**
 * Who is asking: the teacher with the signed cookie, a script with the right code in the
 * header, or nobody. A wrong code in the header counts as a failed attempt, in the same limit
 * as the form (R1-1 of #171): otherwise the header would let anyone try codes without end.
 * While the limit is on, even the right code gets "blocked", so it never tells which one was good.
 */
export function checkAccess(
  request: TeacherRequest,
  now: number,
  limiter: AttemptLimiter = attemptLimiter,
): "cookie" | "header" | "blocked" | "wrong-header" | "none" {
  const code = profesorCode();
  if (validSession(request.cookies.get(PROFESOR_COOKIE)?.value, code, now)) return "cookie";
  const header = request.headers.get(PROFESOR_HEADER);
  if (header === null) return "none";
  const key = LIMIT_KEY;
  if (limiter.retryAfter(key, now) > 0) return "blocked";
  if (sameSecret(header.trim(), code)) return "header";
  limiter.fail(key, now);
  return "wrong-header";
}

/** Is this request the teacher's: the signed cookie, or the code in the scripts' header? */
export function isProfesor(request: TeacherRequest, now: number, limiter: AttemptLimiter = attemptLimiter): boolean {
  const access = checkAccess(request, now, limiter);
  return access === "cookie" || access === "header";
}

// ── Demo access (#285) ────────────────────────────────────────────────────────────────

/**
 * Demo mode, ON unless MODO_DEMO=0 (the app is a demo): the teacher enters without the code and
 * the families by the student's name.
 * The cookies are the same signed ones as always; only how they are obtained changes. Read on
 * every request, so turning it off is changing the variable and restarting.
 */
export const modoDemo = (): boolean => process.env.MODO_DEMO?.trim() !== "0";

const HERE = "http://radar.invalid";

/**
 * Where the teacher goes after entering: only a teacher page of this app, resolved the way the
 * browser resolves it (the same rule as nextPath in app/profesor/entrar/formulario.tsx, which is
 * a client module and can't be imported here).
 */
export function teacherNextPath(next: string | null): string {
  if (!next?.startsWith("/")) return "/profesor";
  let url: URL;
  try {
    url = new URL(next, HERE);
  } catch {
    return "/profesor";
  }
  if (url.origin !== HERE) return "/profesor";
  if (url.pathname === "/profesor/entrar") return "/profesor";
  if (url.pathname !== "/profesor" && !url.pathname.startsWith("/profesor/")) return "/profesor";
  return `${url.pathname}${url.search}${url.hash}`;
}
