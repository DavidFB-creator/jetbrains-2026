import { connection } from "next/server";
import { z } from "zod";
import { ownHand, setOwnHand } from "@/lib/clase/manos-servidor";
import { getStudentId } from "@/lib/session";
import { jsonError, readBody } from "@/lib/tutorias/peticion";
import { studentExists } from "@/lib/tutorias/servidor";

const SAY = "Di si levantas o bajas la mano.";
const bodySchema = z.object({ raised: z.boolean({ error: SAY }) }, { error: SAY });
const NO_STUDENT = "Hace falta entrar como alumno.";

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
  try {
    const studentId = await currentStudent();
    if (!studentId) return jsonError(NO_STUDENT, 401);
    const body = await readBody(request, bodySchema, SAY);
    if (!body.ok) return jsonError(body.error, 400);
    return Response.json(await setOwnHand(studentId, body.data.raised));
  } catch (e) {
    console.error("POST /api/mano", e);
    return jsonError("No se ha podido cambiar la mano.", 500);
  }
}

/** GET /api/mano → { raised, since }: whether this student has their hand up. */
export async function GET() {
  // Outside the try: during the build this promise rejects on purpose so Next
  // marks the route as dynamic. The catch below must not swallow that rejection.
  await connection();
  try {
    const studentId = await currentStudent();
    if (!studentId) return jsonError(NO_STUDENT, 401);
    const hand = await ownHand(studentId);
    return Response.json({ raised: hand !== null, since: hand?.since ?? null }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error("GET /api/mano", e);
    return jsonError("No se ha podido saber si tienes la mano levantada.", 500);
  }
}
