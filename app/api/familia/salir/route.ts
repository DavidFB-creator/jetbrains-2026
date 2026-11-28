import { CLEAR_FAMILY_COOKIE } from "@/lib/familia/acceso";

/** POST /api/familia/salir → { ok: true } and the `familia` cookie deleted. */
export async function POST() {
  const res = Response.json({ ok: true });
  res.headers.append("set-cookie", CLEAR_FAMILY_COOKIE);
  return res;
}
