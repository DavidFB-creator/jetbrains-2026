import { connection } from "next/server";
import { z } from "zod";
import { ownHand, setOwnHand, touchOwnHand } from "@/lib/clase/manos-servidor";
import { idiomaDeCookies } from "@/lib/i18n/idiomas";
import { tDe } from "@/lib/i18n/traducir";
import type { T } from "@/lib/i18n/tipos";
import { getStudentId } from "@/lib/session";
import { jsonError, readBody } from "@/lib/tutorias/peticion";
import { studentExists } from "@/lib/tutorias/servidor";

const bodySchema = (t: T) => z.object({ raised: z.boolean({ error: t("alumno.api.mano.di") }) }, { error: t("alumno.api.mano.di") });
/** The errors in the language of the request's cookie (#272). */
const tPara = (request?: Request) => tDe(idiomaDeCookies(request?.headers.get("cookie")));

/** The student of the `studentId` cookie, if it exists. */
async function currentStudent(): Promise<string | null> {
  const studentId = await getStudentId();
  return studentId && (await studentExists(studentId)) ? studentId : null;
}

/**
 * POST /api/mano { raised } → { raised, since }: «Levantar la mano» (#219). Only their own hand.
 * Raising it twice keeps one (and its place in the queue).
 */
export async function POST(request: Request) {
  const t = tPara(request);
  try {
    const studentId = await currentStudent();
    if (!studentId) return jsonError(t("alumno.api.hayQueEntrar"), 401);
    const body = await readBody(request, bodySchema(t), t("alumno.api.mano.di"));
    if (!body.ok) return jsonError(body.error, 400);
    return Response.json(await setOwnHand(studentId, body.data.raised));
  } catch (e) {
    console.error("POST /api/mano", e);
    return jsonError(t("alumno.api.mano.noCambia"), 500);
  }
}

/** GET /api/mano → { raised, since }: whether this student has their hand up. */
export async function GET(request?: Request) {
  // Outside the try: during the build this promise rejects on purpose so Next
  // marks the route as dynamic. The catch below must not swallow that rejection.
  await connection();
  const t = tPara(request);
  try {
    const studentId = await currentStudent();
    if (!studentId) return jsonError(t("alumno.api.hayQueEntrar"), 401);
    const hand = await ownHand(studentId);
    return Response.json({ raised: hand !== null, since: hand?.since ?? null }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error("GET /api/mano", e);
    return jsonError(t("alumno.api.mano.noSabe"), 500);
  }
}

/**
 * PATCH /api/mano → { raised }: the student's page is still open with the hand up (every 20 s).
 * Never raises a hand; once the page stops (the student left), the hand goes down by itself.
 */
export async function PATCH(request: Request) {
  const t = tPara(request);
  try {
    const studentId = await currentStudent();
    if (!studentId) return jsonError(t("alumno.api.hayQueEntrar"), 401);
    return Response.json({ raised: await touchOwnHand(studentId) }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error("PATCH /api/mano", e);
    return jsonError(t("alumno.api.mano.noSabe"), 500);
  }
}
