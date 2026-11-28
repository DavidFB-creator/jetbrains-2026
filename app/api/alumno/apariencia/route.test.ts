// Alumnitos (#214), through the real routes: each student only ever changes their own.
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getMapa } from "@/app/api/clase/mapa/route";
import { aparienciaDesde } from "@/lib/alumnitos/apariencia";
import { pushTestSchema } from "@/lib/db/testing";
import { getStudentId } from "@/lib/session";
import { GET, PUT } from "./route";

vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => {},
}));
vi.mock("@/lib/session", () => ({ getStudentId: vi.fn() }));

const ANA = "0b0e7c1e-6a3f-4c55-9d2e-5f1a2b3c4d5e";
const BRUNO = "11111111-2222-4333-8444-555555555555";
const as = (id: string | null) => vi.mocked(getStudentId).mockResolvedValue(id);
const put = (body: unknown) =>
  PUT(new Request("http://localhost/api/alumno/apariencia", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }));
const mine = async () => ((await (await GET()).json()) as { appearance: unknown }).appearance;
const elegida = { color: "rosa", sombrero: null, cuello: null, zapatos: null, mano: null };

beforeAll(async () => {
  const { db, schema } = await pushTestSchema();
  await db.insert(schema.students).values([
    { id: ANA, name: "Ana" },
    { id: BRUNO, name: "Bruno" },
  ]);
});
beforeEach(() => {
  as(ANA);
});

describe("GET/PUT /api/alumno/apariencia (#214)", () => {
  it("sin apariencia guardada, la de por defecto: estable, sacada del id", async () => {
    expect(await mine()).toEqual(aparienciaDesde(ANA));
    expect(await mine()).toEqual(aparienciaDesde(ANA));
  });

  it("el alumno guarda la suya y la vuelve a ver", async () => {
    const res = await put({ appearance: elegida });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ appearance: elegida });
    expect(await mine()).toEqual(elegida);
  });

  it("un alumno no cambia la apariencia de otro, ni mandando su id", async () => {
    as(BRUNO);
    const antes = await mine();
    as(ANA);
    const conId = await put({ appearance: { ...elegida, color: "azul" }, studentId: BRUNO });
    expect(conId.status).toBe(400);
    expect((await put({ appearance: { ...elegida, color: "naranja" } })).status).toBe(200); // Ana changes hers
    as(BRUNO);
    expect(await mine()).toEqual(antes);
    expect(antes).toEqual(aparienciaDesde(BRUNO));
  });

  it("un id fuera del catálogo, texto libre o una clave de más → 400 con el motivo", async () => {
    for (const appearance of [
      { ...elegida, color: "plateado" },
      { ...elegida, sombrero: "corona" },
      { ...elegida, color: "<script>" },
      { ...elegida, puntos: 100 },
    ]) {
      const res = await put({ appearance });
      expect(res.status, JSON.stringify(appearance)).toBe(400);
      expect(await res.json()).toEqual({ error: expect.any(String) });
    }
    const roto = await PUT(new Request("http://localhost/api/alumno/apariencia", { method: "PUT", body: "{" }));
    expect(roto.status).toBe(400);
  });

  it("401 sin cookie de alumno o con la de un alumno que no existe", async () => {
    as(null);
    expect((await GET()).status).toBe(401);
    expect((await put({ appearance: elegida })).status).toBe(401);
    as("22222222-3333-4444-8555-666666666666");
    expect((await GET()).status).toBe(401);
    expect((await put({ appearance: elegida })).status).toBe(401);
  });

  it("el mapa del profesor lleva la apariencia de cada alumno (guardada o por defecto)", async () => {
    as(ANA);
    await put({ appearance: elegida });
    const mapa = (await (await getMapa()).json()) as { students: { id: string; appearance: unknown }[] };
    expect(mapa.students.find((s) => s.id === ANA)?.appearance).toEqual(elegida);
    expect(mapa.students.find((s) => s.id === BRUNO)?.appearance).toEqual(aparienciaDesde(BRUNO));
  });
});
