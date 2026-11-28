import { connection } from "next/server";
import { getExerciseView } from "@/lib/clase/ejercicio-servidor";

const EXERCISE_ID = /^[a-z0-9-]{1,80}$/;

/**
 * GET /api/clase/ejercicio/[id] → { exercise, counts, meanAttemptsToSolve, groups: [{ key, kind, output, label,
 * correct, students, example, diagnosis }] }. Read only: it never runs code. 400 bad id, 404 unknown exercise.
 */
export async function GET(_request: Request, ctx: RouteContext<"/api/clase/ejercicio/[id]">) {
  // Outside the try: during the build this promise rejects on purpose so Next
  // marks the route as dynamic. The catch below must not swallow that rejection.
  await connection();
  const { id } = await ctx.params;
  if (!EXERCISE_ID.test(id))
    return Response.json({ error: "El identificador del ejercicio no es válido." }, { status: 400 });

  try {
    const view = await getExerciseView(id);
    if (!view) return Response.json({ error: "Ese ejercicio no existe." }, { status: 404 });
    return Response.json(view);
  } catch (error) {
    console.error("GET /api/clase/ejercicio/[id]", error);
    return Response.json({ error: "No se ha podido cargar el ejercicio." }, { status: 500 });
  }
}
