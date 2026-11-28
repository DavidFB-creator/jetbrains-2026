import { connection } from "next/server";
import { getClassMap } from "@/lib/clase/datos";

/** GET /api/clase/mapa → { students, exercises, cells, needsSupport, ahead } */
export async function GET() {
  // Outside the try: during the build this promise rejects on purpose so Next
  // marks the route as dynamic. The catch below must not swallow that rejection.
  await connection();
  try {
    return Response.json(await getClassMap());
  } catch (error) {
    console.error("GET /api/clase/mapa", error);
    return Response.json({ error: "No se ha podido cargar el mapa de la clase." }, { status: 500 });
  }
}
