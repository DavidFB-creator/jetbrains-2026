import { PROFESOR_COOKIE } from "@/lib/profesor/acceso";

/** POST /api/profesor/salir → { ok: true } and the teacher's cookie deleted. */
export async function POST() {
  const res = Response.json({ ok: true });
  res.headers.append("set-cookie", `${PROFESOR_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`);
  return res;
}
