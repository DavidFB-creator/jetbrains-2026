import { lowerHand } from "@/lib/clase/manos-servidor";
import { jsonErrorT, UUID } from "@/lib/tutorias/peticion";

/** POST /api/clase/manos/[studentId]/bajar → { lowered: 0 | 1 }: the teacher lowers one hand (#219). */
export async function POST(_request: Request, ctx: RouteContext<"/api/clase/manos/[studentId]/bajar">) {
  const { studentId } = await ctx.params;
  if (!UUID.test(studentId)) return jsonErrorT("profesor.api.idAlumno", 400);
  try {
    return Response.json({ lowered: await lowerHand(studentId) });
  } catch (e) {
    console.error("POST /api/clase/manos/[studentId]/bajar", e);
    return jsonErrorT("profesor.api.bajarMano", 500);
  }
}
