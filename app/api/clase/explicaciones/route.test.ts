import OpenAI from "openai";
import { eq } from "drizzle-orm";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { proposeExplanations } from "@/lib/ai/analista";
import { AiUnavailableError } from "@/lib/ai/client";
import { getLatestExplanations } from "@/lib/clase/explicaciones";
import { pushTestSchema } from "@/lib/db/testing";
import { PATCH, POST } from "./route";

vi.mock("@/lib/ai/analista", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/ai/analista")>()),
  proposeExplanations: vi.fn(),
}));
vi.mock("@/lib/clase/datos", () => ({
  getClassGroups: vi.fn(async () => [
    {
      category: "range_includes_end",
      name: "Cree que range(n) incluye n",
      students: [{ id: "s1", name: "Ana" }],
      examples: [{ studentName: "Ana", answer: "for i in range(1, 5):", evidence: "Espera el 5." }],
    },
  ]),
}));
vi.mock("@/lib/exercises", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/exercises")>()),
  getMisconceptions: vi.fn(async () => [
    { id: "range_includes_end", name: "Cree que range(n) incluye n", description: "…", example: "range(5)" },
  ]),
}));

const OPTIONS = [
  { style: "analogia", text: "Como un ascensor que se para antes del último piso." },
  { style: "dibujo", text: "0 1 2 3 4 | 5" },
  { style: "ejemplo", text: "range(3) imprime 0, 1 y 2." },
] as const;

let db: Awaited<ReturnType<typeof pushTestSchema>>["db"];
let schema: Awaited<ReturnType<typeof pushTestSchema>>["schema"];

const request = (method: string, body: unknown) =>
  new Request("http://localhost/api/clase/explicaciones", {
    method,
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
const post = (body: unknown) => POST(request("POST", body));
const patch = (body: unknown) => PATCH(request("PATCH", body));

beforeAll(async () => {
  ({ db, schema } = await pushTestSchema());
});

beforeEach(() => {
  vi.mocked(proposeExplanations).mockReset().mockResolvedValue([...OPTIONS]);
});

describe("POST /api/clase/explicaciones", () => {
  it("guarda las opciones del Analista sin elegir ninguna", async () => {
    const res = await post({ category: "range_includes_end" });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ id: expect.any(Number), options: OPTIONS });

    const [row] = await db.select().from(schema.explanations).where(eq(schema.explanations.id, body.id));
    expect(row).toMatchObject({ category: "range_includes_end", chosenIndex: null, editedText: null });
    expect(row.options).toEqual(OPTIONS);
  });

  it("pasa al Analista el error y los ejemplos del grupo", async () => {
    await post({ category: "range_includes_end" });
    expect(vi.mocked(proposeExplanations).mock.calls[0][0]).toMatchObject({
      misconception: { id: "range_includes_end" },
      studentCount: 1,
      examples: [{ evidence: "Espera el 5." }],
    });
  });

  it("400 con un cuerpo que no es JSON o una categoría fuera de la lista", async () => {
    expect((await post("{no-json")).status).toBe(400);
    expect((await post({ category: "other" })).status).toBe(400);
    expect((await post({ category: "inventado" })).status).toBe(400);
    expect(proposeExplanations).not.toHaveBeenCalled();
  });

  it("400 si la categoría no está en errores.json", async () => {
    const res = await post({ category: "off_by_one" });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: expect.stringContaining("off_by_one") });
  });

  it("503 sin IA configurada y 502 si la IA falla, sin guardar nada", async () => {
    const before = (await db.select().from(schema.explanations)).length;
    vi.mocked(proposeExplanations).mockRejectedValueOnce(new AiUnavailableError());
    expect((await post({ category: "range_includes_end" })).status).toBe(503);
    vi.mocked(proposeExplanations).mockRejectedValueOnce(new Error("timeout"));
    const res = await post({ category: "range_includes_end" });
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: expect.any(String) });
    expect((await db.select().from(schema.explanations)).length).toBe(before);
  });
});

describe("POST /api/clase/explicaciones: errores de configuración de la IA", () => {
  afterEach(() => vi.restoreAllMocks()); // console spies
  const unsupportedReasoning = () => {
    const message = "Unsupported parameter: 'reasoning.effort' is not supported with this model.";
    return OpenAI.APIError.generate(
      400,
      { error: { code: "unsupported_parameter", param: "reasoning.effort", message } },
      message,
      new Headers(),
    );
  };

  it("deja en el log qué cambiar en .env.local y el profesor ve el mismo error de siempre", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.mocked(proposeExplanations).mockRejectedValueOnce(unsupportedReasoning());

    const res = await post({ category: "range_includes_end" });
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({
      error: "La IA no ha podido proponer explicaciones. Puedes volver a intentarlo.",
    });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("OPENAI_REASONING_EFFORT=default"));
  });

  it("con un error que no es de configuración no añade pista", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.mocked(proposeExplanations).mockRejectedValueOnce(new Error("timeout"));
    expect((await post({ category: "range_includes_end" })).status).toBe(502);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe("PATCH /api/clase/explicaciones", () => {
  const create = async () => (await (await post({ category: "range_includes_end" })).json()).id as number;

  it("guarda la opción elegida y la edición, y se conserva al volver a leer", async () => {
    const id = await create();
    const res = await patch({ id, chosenIndex: 1, editedText: "  0 1 2 3 4 · el 5 no entra  " });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });

    const latest = await getLatestExplanations();
    expect(latest.range_includes_end).toMatchObject({ id, chosenIndex: 1, editedText: "0 1 2 3 4 · el 5 no entra" });
  });

  it("sin edición, o con el mismo texto que la opción, editedText queda a null", async () => {
    const id = await create();
    await patch({ id, chosenIndex: 0, editedText: "cambio" });
    await patch({ id, chosenIndex: 2 });
    expect((await getLatestExplanations()).range_includes_end).toMatchObject({ chosenIndex: 2, editedText: null });
    await patch({ id, chosenIndex: 0, editedText: OPTIONS[0].text });
    expect((await getLatestExplanations()).range_includes_end).toMatchObject({ chosenIndex: 0, editedText: null });
  });

  it("400 con datos no válidos o una opción que no existe, 404 si la propuesta no existe", async () => {
    const id = await create();
    expect((await patch({ id, chosenIndex: -1 })).status).toBe(400);
    expect((await patch({ id, chosenIndex: 0, editedText: "   " })).status).toBe(400);
    expect((await patch({ id: "x", chosenIndex: 0 })).status).toBe(400);
    expect((await patch({ id, chosenIndex: 3 })).status).toBe(400);
    expect((await patch({ id: 999_999, chosenIndex: 0 })).status).toBe(404);
    expect((await getLatestExplanations()).range_includes_end).toMatchObject({ id, chosenIndex: null });
  });
});
