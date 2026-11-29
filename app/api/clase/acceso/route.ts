import { networkInterfaces } from "node:os";
import { connection } from "next/server";
import { accessUrls } from "@/lib/clase/acceso";
import { jsonErrorT } from "@/lib/i18n/servidor";

/**
 * GET /api/clase/acceso → { urls: [{ url, name, likely }] }. Read only.
 * The addresses of this machine on the local network, with the port and protocol
 * the teacher used to open the panel. Empty when there is no network.
 */
export async function GET(request: Request) {
  // Outside the try: during the build this promise rejects on purpose so Next
  // marks the route as dynamic. The catch below must not swallow that rejection.
  await connection();
  try {
    const { protocol, port } = new URL(request.url);
    return Response.json({ urls: accessUrls(networkInterfaces(), { protocol, port }) });
  } catch (error) {
    console.error("GET /api/clase/acceso", error);
    return jsonErrorT("profesor.api.redEquipo", 500);
  }
}
