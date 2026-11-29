import { connection } from "next/server";
import { getWorkGroups } from "@/lib/clase/grupos-trabajo-servidor";
import { jsonErrorT } from "@/lib/i18n/servidor";

const SEED = /^\d{1,10}$/;

/**
 * GET /api/clase/grupos-trabajo?semilla=N → { seed, groups: [{ members: [{ id, name, appearance }],
 * exercise: { id, title } | null, note: string | null }] }. `note` is for the teacher only (#217).
 * Without `semilla` (or with a wrong one), a new one. 400 never: a bad seed just means «otra».
 */
export async function GET(request: Request) {
  // Outside the try: during the build this promise rejects on purpose so Next
  // marks the route as dynamic. The catch below must not swallow that rejection.
  await connection();
  const raw = new URL(request.url).searchParams.get("semilla") ?? "";
  const seed = SEED.test(raw) ? Number(raw) % 2 ** 32 : Math.floor(Math.random() * 2 ** 32);
  try {
    return Response.json({ seed, groups: await getWorkGroups(seed) });
  } catch (error) {
    console.error("GET /api/clase/grupos-trabajo", error);
    return jsonErrorT("profesor.api.gruposTrabajo", 500);
  }
}
