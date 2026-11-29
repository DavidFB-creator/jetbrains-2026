import { beforeAll, describe, expect, it, vi } from "vitest";
import { pushTestSchema } from "@/lib/db/testing";
import { DELETE, GET, POST } from "./route";

// Outside a request, connection() has nothing to wait for.
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => {},
}));

const IDS = {
  ana: "0b0e7c1e-6a3f-4c55-9d2e-5f1a2b3c4d01",
  bea: "0b0e7c1e-6a3f-4c55-9d2e-5f1a2b3c4d02",
  carlos: "0b0e7c1e-6a3f-4c55-9d2e-5f1a2b3c4d03",
  dani: "0b0e7c1e-6a3f-4c55-9d2e-5f1a2b3c4d04",
};
const later = () => new Date(Date.now() + 60_000); // clearly after the mark

let db: Awaited<ReturnType<typeof pushTestSchema>>["db"];
let schema: Awaited<ReturnType<typeof pushTestSchema>>["schema"];

const request = (method: string, body: unknown) =>
  new Request("http://localhost/api/clase/explicado", {
    method,
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
const marks = async () => (await (await GET()).json()).marks;

async function fail(student: string, exerciseId: string, category: "range_includes_end" | "off_by_one" = "range_includes_end") {
  const [a] = await db
    .insert(schema.attempts)
    .values({ studentId: student, exerciseId, answer: "x", output: "", passed: false, timedOut: false })
    .returning({ id: schema.attempts.id });
  await db
    .insert(schema.diagnoses)
    .values({ studentId: student, exerciseId, attemptId: a.id, category, confidence: 0.9, evidence: "…" });
}
const pass = (student: string, exerciseId: string) =>
  db
    .insert(schema.attempts)
    .values({ studentId: student, exerciseId, answer: "ok", output: "", passed: true, timedOut: false, createdAt: later() });

beforeAll(async () => {
  ({ db, schema } = await pushTestSchema());
  await db.insert(schema.students).values(Object.entries(IDS).map(([name, id]) => ({ id, name })));
  for (const s of [IDS.ana, IDS.bea, IDS.carlos]) await fail(s, "contar-hasta-5");
  // A chosen explanation for the group.
  await db.insert(schema.explanations).values({
    category: "range_includes_end",
    options: [
      { style: "analogia", text: "Como un ascensor…" },
      { style: "ejemplo", text: "range(3) da 0, 1 y 2." },
    ],
    chosenIndex: 1,
    editedText: null,
  });
});

describe("/api/clase/explicado", () => {
  it("sin marcas, la lista está vacía", async () => {
    expect(await marks()).toEqual([]);
  });

  it("«Lo he explicado» guarda el grupo de ese momento y la explicación elegida", async () => {
    const res = await POST(request("POST", { category: "range_includes_end" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(await marks()).toEqual([
      {
        category: "range_includes_end",
        name: "Cree que `range(n)` incluye `n`",
        explainedAt: expect.any(String),
        explanation: { style: "ejemplo", text: "range(3) da 0, 1 y 2." },
        total: 3,
        solved: 0,
      },
    ]);
  });

  it("solo cuentan los que estaban en el grupo y aprueban después", async () => {
    await fail(IDS.dani, "contar-hasta-5"); // joins the group after the explanation
    await pass(IDS.ana, "contar-hasta-5");
    await pass(IDS.dani, "contar-hasta-5");
    expect((await marks())[0]).toMatchObject({ total: 3, solved: 1 });
    await pass(IDS.bea, "contar-hasta-5");
    expect((await marks())[0]).toMatchObject({ total: 3, solved: 2 });
  });

  it("marcar otra vez sustituye a la marca anterior, con el grupo de ahora", async () => {
    await fail(IDS.carlos, "cuenta-atras");
    await POST(request("POST", { category: "range_includes_end" }));
    const now = await marks();
    expect(now).toHaveLength(1);
    expect(now[0]).toMatchObject({ total: 1, solved: 0 }); // only Carlos is still in the group
  });

  it("409 si el grupo está vacío y 400 con una categoría que no es de la lista", async () => {
    expect((await POST(request("POST", { category: "off_by_one" }))).status).toBe(409);
    expect((await POST(request("POST", { category: "inventado" }))).status).toBe(400);
    expect((await POST(request("POST", "{no-json"))).status).toBe(400);
  });

  it("deshacer borra la marca; deshacer otra vez da 404", async () => {
    expect((await DELETE(request("DELETE", { category: "range_includes_end" }))).status).toBe(200);
    expect(await marks()).toEqual([]);
    expect((await DELETE(request("DELETE", { category: "range_includes_end" }))).status).toBe(404);
  });
});
