import { getExercises, toPublic } from "@/lib/exercises";

/** GET /api/ejercicios → { exercises }: only the public view (no solution or hints). */
export async function GET() {
  // Roto a propósito (#181, no fusionar): solo falla con la app compilada y arrancada.
  if (process.env.NODE_ENV === "production") return Response.json({ error: "roto a propósito" }, { status: 500 });
  try {
    const exercises = (await getExercises()).map(toPublic);
    return Response.json({ exercises });
  } catch (error) {
    console.error(error);
    return Response.json({ error: "No se han podido cargar los ejercicios." }, { status: 500 });
  }
}
