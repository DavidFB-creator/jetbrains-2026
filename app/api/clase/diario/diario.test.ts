// Class diary for the families (#216), through the real routes.
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as postEntrar } from "@/app/api/familia/entrar/route";
import { GET as getFamiliaDiario } from "@/app/api/familia/diario/route";
import { GET as getFamiliaImagen } from "@/app/api/familia/diario/[id]/imagen/route";
import { pushTestSchema } from "@/lib/db/testing";
import { familyLimiter } from "@/lib/familia/acceso";
import { createFamilyCode } from "@/lib/familia/servidor";
import { leerImagen } from "@/lib/diario/diario";
import { DELETE } from "./[id]/route";
import { GET as getImagen } from "./[id]/imagen/route";
import { GET, POST } from "./route";

vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => {},
}));

const ANA = "0b0e7c1e-6a3f-4c55-9d2e-5f1a2b3c4d5e";
// A real 1×1 PNG.
const PNG_1X1 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]).toString("base64");

const post = (body: unknown) =>
  POST(new Request("http://localhost/api/clase/diario", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }));
const params = (id: number | string) => ({ params: Promise.resolve({ id: String(id) }) });
let familia = "";

beforeAll(async () => {
  const { db, schema } = await pushTestSchema();
  await db.insert(schema.students).values({ id: ANA, name: "Ana Alfa" });
  familyLimiter.resetAll();
  const code = (await createFamilyCode(ANA))!;
  const res = await postEntrar(new Request("http://localhost/api/familia/entrar", { method: "POST", body: JSON.stringify({ codigo: code }) }));
  familia = res.headers.get("set-cookie")!.split(";")[0];
});
beforeEach(() => {
  familyLimiter.resetAll();
});

const diarioFamilia = async (cookie?: string) => getFamiliaDiario(new Request("http://localhost/api/familia/diario", { headers: cookie ? { cookie } : {} }));

describe("diario de clase (#216)", () => {
  it("el profesor envía la pizarra con una frase, y todas las familias la ven", async () => {
    const res = await post({ text: "  Hoy hemos aprendido a contar con range  ", image: `data:image/png;base64,${PNG_1X1}` });
    expect(res.status).toBe(200);
    const { id } = (await res.json()) as { id: number };

    const lista = (await (await GET()).json()) as { entries: { id: number; text: string; imageUrl: string }[] };
    expect(lista.entries[0]).toMatchObject({ id, text: "Hoy hemos aprendido a contar con range", imageUrl: `/api/clase/diario/${id}/imagen` });

    const fam = await diarioFamilia(familia);
    expect(fam.status).toBe(200);
    const texto = await fam.text();
    expect(JSON.parse(texto).entries[0]).toMatchObject({ id, text: "Hoy hemos aprendido a contar con range", imageUrl: `/api/familia/diario/${id}/imagen` });
    // Nothing about any student: not the name, not the id.
    for (const secreto of ["Ana", ANA, "student"]) expect(texto).not.toContain(secreto);
  });

  it("la imagen se sirve como image/png, a la familia con su cookie y al profesor", async () => {
    const { id } = (await (await post({ text: "Bucles", image: PNG_1X1 })).json()) as { id: number };
    const fam = await getFamiliaImagen(new Request("http://localhost", { headers: { cookie: familia } }), params(id));
    expect(fam.status).toBe(200);
    expect(fam.headers.get("content-type")).toBe("image/png");
    expect(Buffer.from(await fam.arrayBuffer()).equals(Buffer.from(PNG_1X1, "base64"))).toBe(true);
    const profe = await getImagen(new Request("http://localhost"), params(id));
    expect(profe.headers.get("content-type")).toBe("image/png");
  });

  it("sin la cookie de una familia (o con una falsa): 401, el diario y la imagen", async () => {
    expect((await diarioFamilia()).status).toBe(401);
    expect((await diarioFamilia(familia.replace(ANA, "11111111-2222-4333-8444-555555555555"))).status).toBe(401);
    const { id } = (await (await post({ text: "Sangría", image: PNG_1X1 })).json()) as { id: number };
    expect((await getFamiliaImagen(new Request("http://localhost"), params(id))).status).toBe(401);
  });

  it("una imagen que no es PNG → 400; de más de 1 MB → 413; sin frase o con más de 200 caracteres → 400", async () => {
    expect((await post({ text: "Hola", image: JPEG })).status).toBe(400);
    expect((await post({ text: "Hola", image: `data:image/jpeg;base64,${JPEG}` })).status).toBe(400);
    expect((await post({ text: "Hola", image: "esto no es base64 %%%" })).status).toBe(400);
    const grande = Buffer.concat([Buffer.from(PNG_1X1, "base64"), Buffer.alloc(1024 * 1024 + 10)]).toString("base64");
    const res = await post({ text: "Hola", image: grande });
    expect(res.status).toBe(413);
    expect(await res.json()).toEqual({ error: expect.stringContaining("1 MB") });
    expect((await post({ text: "   ", image: PNG_1X1 })).status).toBe(400);
    expect((await post({ text: "a".repeat(201), image: PNG_1X1 })).status).toBe(400);
    expect((await post({ text: "Hola" })).status).toBe(400);
  });

  it("borrar una entrada la quita para las familias (y su imagen ya no se sirve)", async () => {
    const { id } = (await (await post({ text: "Para borrar", image: PNG_1X1 })).json()) as { id: number };
    const antes = (await (await diarioFamilia(familia)).json()) as { entries: { id: number }[] };
    expect(antes.entries.some((e) => e.id === id)).toBe(true);

    expect(await (await DELETE(new Request("http://localhost", { method: "DELETE" }), params(id))).json()).toEqual({ ok: true });
    const despues = (await (await diarioFamilia(familia)).json()) as { entries: { id: number }[] };
    expect(despues.entries.some((e) => e.id === id)).toBe(false);
    expect((await getFamiliaImagen(new Request("http://localhost", { headers: { cookie: familia } }), params(id))).status).toBe(404);
    expect((await DELETE(new Request("http://localhost", { method: "DELETE" }), params(id))).status).toBe(404);
    expect((await DELETE(new Request("http://localhost", { method: "DELETE" }), params("abc"))).status).toBe(400);
  });

  it("las familias ven las 10 últimas, la más nueva primero", async () => {
    for (let i = 0; i < 12; i++) await post({ text: `Entrada ${i}`, image: PNG_1X1 });
    const { entries } = (await (await diarioFamilia(familia)).json()) as { entries: { text: string }[] };
    expect(entries).toHaveLength(10);
    expect(entries[0].text).toBe("Entrada 11");
  });

  it("leerImagen mira la firma del PNG, no lo que dice ser", () => {
    expect(leerImagen(`data:image/png;base64,${JPEG}`)).toMatchObject({ ok: false, status: 400 });
    expect(leerImagen(PNG_1X1)).toMatchObject({ ok: true });
    expect(leerImagen(undefined)).toMatchObject({ ok: false, status: 400 });
  });
});
