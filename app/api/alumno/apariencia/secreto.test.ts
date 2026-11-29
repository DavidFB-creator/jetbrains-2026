// The secret capybara costume (#259), through the real routes: only students called María may wear
// it, and for anyone else it is just a piece that doesn't exist.
import { beforeAll, describe, expect, it, vi } from "vitest";
import { GET as getMapa } from "@/app/api/clase/mapa/route";
import type { Apariencia } from "@/lib/alumnitos/apariencia";
import { pushTestSchema } from "@/lib/db/testing";
import { getStudentId } from "@/lib/session";
import { GET, PUT } from "./route";

vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => {},
}));
vi.mock("@/lib/session", () => ({ getStudentId: vi.fn() }));

const MARIA = "0b0e7c1e-6a3f-4c55-9d2e-5f1a2b3c4d5e";
const MARIANA = "11111111-2222-4333-8444-555555555555";
const ANA_MARIA = "22222222-3333-4444-8555-666666666666";
const as = (id: string) => vi.mocked(getStudentId).mockResolvedValue(id);
const put = (appearance: unknown) =>
  PUT(new Request("http://localhost/api/alumno/apariencia", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ appearance }) }));
const mine = async () => ((await (await GET()).json()) as { appearance: unknown }).appearance;

const CAPIBARA: Apariencia = { color: "capibara", sombrero: "capucha-capibara", cuello: "pajarita", zapatos: null, mano: "mandarina" };
const VERDE = { color: "verde", sombrero: null, cuello: null, zapatos: null, mano: null };
const con = (pieza: object) => ({ ...VERDE, ...pieza });

beforeAll(async () => {
  const { db, schema } = await pushTestSchema();
  await db.insert(schema.students).values([
    { id: MARIA, name: "MARÍA López" },
    { id: MARIANA, name: "Mariana" },
    // Saved before (or by hand): she is not María, so it must not show.
    { id: ANA_MARIA, name: "Ana María", appearance: CAPIBARA },
  ]);
});

describe("disfraz secreto de capibara (#259)", () => {
  it("María lo guarda, completo y combinado con otras piezas → 200, y lo vuelve a ver", async () => {
    as(MARIA);
    const res = await put(CAPIBARA);
    expect(res.status).toBe(200);
    expect(await mine()).toEqual(CAPIBARA);
  });

  it("quien no se llama María → 400, con el mismo mensaje que una pieza que no existe", async () => {
    as(MARIANA);
    for (const [pieza, motivo] of [
      [{ sombrero: "capucha-capibara" }, "No está en el catálogo de los alumnitos."],
      [{ mano: "mandarina" }, "No está en el catálogo de los alumnitos."],
      [{ color: "capibara" }, "Ese color no está en el catálogo de los alumnitos."],
    ] as const) {
      const res = await put(con(pieza));
      expect(res.status, JSON.stringify(pieza)).toBe(400);
      expect(((await res.json()) as { error: string }).error).toBe(motivo);
    }
    // The same answer as an invented piece: no hint that there is something secret.
    const inventada = await put(con({ sombrero: "corona-de-oro" }));
    expect(((await inventada.json()) as { error: string }).error).toBe("No está en el catálogo de los alumnitos.");
  });

  it("si una que no es María lo tenía guardado, se le quita (y conserva lo demás), también en el mapa", async () => {
    as(ANA_MARIA);
    const suya = (await mine()) as Apariencia;
    expect(suya).toMatchObject({ sombrero: null, cuello: "pajarita", mano: null });
    expect(suya.color).not.toBe("capibara");
    const mapa = (await (await getMapa()).json()) as { students: { id: string; appearance: unknown }[] };
    expect(mapa.students.find((s) => s.id === ANA_MARIA)?.appearance).toEqual(suya);
    // María's, on the map just like anyone else's.
    expect(mapa.students.find((s) => s.id === MARIA)?.appearance).toEqual(CAPIBARA);
  });
});
