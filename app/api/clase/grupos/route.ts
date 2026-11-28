import { connection } from "next/server";
import { getClassGroups } from "@/lib/clase/datos";

/** GET /api/clase/grupos → { groups: [{ category, name, students, examples }] } */
export async function GET() {
  // Outside the try: during the build this promise rejects on purpose so Next
  // marks the route as dynamic. The catch below must not swallow that rejection.
  await connection();
  try {
    return Response.json({ groups: await getClassGroups() });
  } catch (error) {
    console.error("GET /api/clase/grupos", error);
    return Response.json({ error: "No se han podido cargar los errores de la clase." }, { status: 500 });
  }
}
