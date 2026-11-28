import { getExercises, toPublic } from "@/lib/exercises";

/** GET /api/ejercicios → { exercises }: only the public view (no solution or hints). */
export async function GET() {
  try {
    const exercises = (await getExercises()).map(toPublic);
    return Response.json({ exercises });
  } catch (error) {
    console.error(error);
    return Response.json({ error: "No se han podido cargar los ejercicios." }, { status: 500 });
  }
}
