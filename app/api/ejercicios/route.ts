import { getExercises, toPublic } from "@/lib/exercises";
import { idiomaContenido } from "@/lib/i18n/servidor";

/** GET /api/ejercicios → { exercises }: only the public view (no solution or hints). */
export async function GET() {
  try {
    const exercises = (await getExercises(await idiomaContenido())).map(toPublic);
    return Response.json({ exercises });
  } catch (error) {
    console.error(error);
    return Response.json({ error: "No se han podido cargar los ejercicios." }, { status: 500 });
  }
}
