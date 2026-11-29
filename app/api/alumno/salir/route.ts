import { STUDENT_COOKIE } from "@/lib/session";

/** POST /api/alumno/salir → { ok: true } and the student's cookie deleted. */
export async function POST() {
  const res = Response.json({ ok: true });
  res.headers.append("set-cookie", `${STUDENT_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`);
  return res;
}
