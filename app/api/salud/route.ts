import { getSalud } from "./estado";

/**
 * GET /api/salud → is the demo ready? DB, content and AI, without exposing the key.
 * `?ia=1` also makes one minimal call to the model (costs a little). Always 200: it is a report.
 */
export async function GET(request: Request) {
  const pingIa = new URL(request.url).searchParams.get("ia") === "1";
  return Response.json(await getSalud({ pingIa }));
}
