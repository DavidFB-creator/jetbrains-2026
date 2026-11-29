// Families (#198): the family code, the `familia` cookie and the attempts limit. Only node:crypto,
// because proxy.ts imports it too; what needs the database is in ./servidor.ts.
import { createHash, createHmac, randomInt } from "node:crypto";
import { ATTEMPTS_WINDOW_MS, AttemptLimiter, sameSecret } from "@/lib/profesor/acceso";

export const FAMILIA_COOKIE = "familia";
export const FAMILY_LOGIN_PATH = "/familia/entrar";
export const FAMILY_SESSION_MS = 30 * 24 * 60 * 60 * 1000;
/** Without 0/O, 1/I or L: a code copied from paper or read aloud can't be mixed up that way. */
export const FAMILY_CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export const FAMILY_CODE_LENGTH = 10;
export const FAMILY_MAX_FAILED_ATTEMPTS = 10;

/** A fresh code: 10 characters, each one drawn with crypto (31¹⁰ ≈ 8·10¹⁴ codes). */
export function generateFamilyCode(): string {
  let code = "";
  for (let i = 0; i < FAMILY_CODE_LENGTH; i++) code += FAMILY_CODE_ALPHABET[randomInt(FAMILY_CODE_ALPHABET.length)];
  return code;
}

/** What the family typed, as the code is stored (capitals, no spaces or dashes), or null if it can't be a code. */
export function normalizeFamilyCode(input: string): string | null {
  const code = input.toUpperCase().replace(/[\s-]/g, "");
  if (code.length !== FAMILY_CODE_LENGTH) return null;
  return [...code].every((c) => FAMILY_CODE_ALPHABET.includes(c)) ? code : null;
}

/** Only this hash is stored. The code is random and long, and 10 tries a minute make guessing it hopeless. */
export function hashFamilyCode(code: string): string {
  return createHash("sha256").update(`familia.${code}`).digest("hex");
}

// ── The `familia` cookie ──────────────────────────────────────────────────────────────

/** An access row, as far as the cookie cares. */
export type FamilyAccessRow = { id: number; studentId: string; codeHash: string; revokedAt: Date | null };
export type FamilyToken = { accessId: number; studentId: string; expires: number; signature: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * HMAC like the teacher's cookie, but its key is the hash of the family's own code, kept only in
 * the database. Whoever has the cookie already knows that code, so cracking the signature offline
 * reveals nothing new (a key taken from the 6-digit teacher code would reveal it in a second). And
 * a key per code means that revoking the code ends its cookies, even after the server restarts.
 */
const sign = (codeHash: string, accessId: number, studentId: string, expires: number) =>
  createHmac("sha256", codeHash).update(`familia.${accessId}.${studentId}.${expires}`).digest("base64url");

/** The cookie's value: which access, which student, until when, and the signature. */
export function familyToken(access: Pick<FamilyAccessRow, "id" | "studentId" | "codeHash">, now: number): string {
  const expires = now + FAMILY_SESSION_MS;
  return `${access.id}.${access.studentId}.${expires}.${sign(access.codeHash, access.id, access.studentId, expires)}`;
}

/**
 * The cookie's parts if it is well formed and has not expired. It doesn't check the signature:
 * that needs the access row (see `familyTokenMatches`). proxy.ts uses this to ask for the cookie.
 */
export function parseFamilyToken(token: string | undefined, now: number): FamilyToken | null {
  const parts = token?.split(".") ?? [];
  if (parts.length !== 4) return null;
  const [idText, studentId, expiresText, signature] = parts;
  if (!/^[1-9]\d{0,14}$/.test(idText) || !UUID.test(studentId) || !/^\d{1,15}$/.test(expiresText)) return null;
  if (!/^[A-Za-z0-9_-]{43}$/.test(signature)) return null; // SHA-256 in base64url
  const expires = Number(expiresText);
  if (expires <= now) return null;
  return { accessId: Number(idText), studentId, expires, signature };
}

/** The signature is this row's, the row is still active and it is the same student. */
export function familyTokenMatches(token: FamilyToken, access: FamilyAccessRow): boolean {
  if (access.id !== token.accessId || access.studentId !== token.studentId || access.revokedAt !== null) return false;
  return sameSecret(token.signature, sign(access.codeHash, access.id, access.studentId, token.expires));
}

/** Set-Cookie: not readable from JavaScript, not sent from other sites, 30 days. */
export const familyCookieHeader = (token: string) =>
  `${FAMILIA_COOKIE}=${token}; Path=/; Max-Age=${FAMILY_SESSION_MS / 1000}; HttpOnly; SameSite=Lax`;
export const CLEAR_FAMILY_COOKIE = `${FAMILIA_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`;

/** A cookie's value from a request's Cookie header (route handlers get a plain Request). */
export function cookieFrom(request: { headers: Headers }, name: string): string | undefined {
  for (const pair of (request.headers.get("cookie") ?? "").split(";")) {
    const [key, ...value] = pair.trim().split("=");
    if (key === name) return value.join("=");
  }
  return undefined;
}

// ── Attempts limit ────────────────────────────────────────────────────────────────────

/**
 * 10 wrong codes a minute among all, like the teacher's limit (#171): x-forwarded-for is set by
 * the client, so a per-address limit could be skipped. A different counter from the teacher's,
 * so an attack on the families' door never locks the teacher out during the demo. A right code
 * does NOT reset it: any family has one, and could otherwise reset the counter between guesses.
 */
const limiterStore = globalThis as unknown as { radarFamiliaLimiter?: AttemptLimiter };
export const familyLimiter = (limiterStore.radarFamiliaLimiter ??= new AttemptLimiter(
  FAMILY_MAX_FAILED_ATTEMPTS,
  ATTEMPTS_WINDOW_MS,
));
export const FAMILY_LIMIT_KEY = "familias";

// ── Demo access by name (#285) ────────────────────────────────────────────────────────

/** «Hugo  Medína» → «hugo medina»: no accents, no case, single spaces. */
export function normalizeName(name: string): string {
  return name.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim().replace(/\s+/g, " ");
}

export type NameMatch<S> = { kind: "one"; student: S } | { kind: "none" } | { kind: "many" };

/**
 * The student a family means by a name (MODO_DEMO, #285). The whole name wins («Hugo Medina»
 * even if there is another Hugo); otherwise the names that start with what was typed, word by
 * word («Hugo» → «Hugo Medina»). More than one: «many», so the family types it in full.
 */
export function matchStudentByName<S extends { name: string }>(input: string, students: readonly S[]): NameMatch<S> {
  const wanted = normalizeName(input);
  if (!wanted) return { kind: "none" };
  const exact = students.filter((s) => normalizeName(s.name) === wanted);
  if (exact.length === 1) return { kind: "one", student: exact[0] };
  if (exact.length > 1) return { kind: "many" };
  const start = students.filter((s) => normalizeName(s.name).startsWith(`${wanted} `));
  if (start.length === 1) return { kind: "one", student: start[0] };
  return start.length > 1 ? { kind: "many" } : { kind: "none" };
}
