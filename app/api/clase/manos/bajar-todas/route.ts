import { lowerAllHands } from "@/lib/clase/manos-servidor";
import { jsonErrorT } from "@/lib/tutorias/peticion";

/** POST /api/clase/manos/bajar-todas → { lowered: n }: the teacher lowers every hand (#219). */
export async function POST() {
  try {
    return Response.json({ lowered: await lowerAllHands() });
  } catch (e) {
    console.error("POST /api/clase/manos/bajar-todas", e);
    return jsonErrorT("profesor.api.bajarManos", 500);
  }
}
