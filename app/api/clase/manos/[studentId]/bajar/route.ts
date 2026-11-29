import { lowerHand } from "@/lib/clase/manos-servidor";
import { jsonError, UUID } from "@/lib/tutorias/peticion";

/** POST /api/clase/manos/[studentId]/bajar → { lowered: 0 | 1 }: the teacher lowers one hand (#219). */
export async function POST(_request: Request, ctx: RouteContext<"/api/clase/manos/[studentId]/bajar">) {
  const { studentId } = await ctx.params;
  if (!UUID.test(studentId)) return jsonError("El identificador del alumno no es válido.", 400);
  try {
    return Response.json({ lowered: await lowerHand(studentId) });
  } catch (e) {
    console.error("POST /api/clase/manos/[studentId]/bajar", e);
    return jsonError("No se ha podido bajar la mano.", 500);
  }
}
