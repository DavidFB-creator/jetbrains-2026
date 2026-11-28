import { NextRequest } from "next/server";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { MAX_BYTES, type Stroke } from "@/components/pizarra/trazos";
import { pushTestSchema } from "@/lib/db/testing";
import { proxy } from "@/proxy";
import { PUT } from "../clase/pizarra/route";
import { GET } from "./route";

// Outside a request, connection() has nothing to wait for.
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => {},
}));

const LINE: Stroke = { tool: "pen", color: "azul", size: 1, points: [100, 100, 400, 300] };
const DOT: Stroke = { tool: "eraser", color: "tinta", size: 2, points: [800, 450] };

const put = (body: unknown) =>
  PUT(
    new Request("http://localhost/api/clase/pizarra", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
const get = (etag?: string) =>
  GET(new Request("http://localhost/api/pizarra", { headers: etag ? { "if-none-match": etag } : {} }));

beforeAll(async () => {
  await pushTestSchema();
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("/api/pizarra y /api/clase/pizarra (#201)", () => {
  it("sin pizarra guardada, no se comparte", async () => {
    const res = await get();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ shared: false });
  });

  it("guardada sin compartir: el alumno no recibe los trazos", async () => {
    const res = await put({ strokes: [LINE, DOT], shared: false });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, updatedAt: expect.any(String) });
    const body = await (await get()).text();
    expect(JSON.parse(body)).toEqual({ shared: false });
    expect(body).not.toContain("points");
  });

  it("compartida: el alumno recibe los trazos y la hora del último cambio", async () => {
    await put({ strokes: [LINE, DOT], shared: true });
    const res = await get();
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({ shared: true, updatedAt: expect.any(String), strokes: [LINE, DOT] });
  });

  it("si nada ha cambiado desde su copia, responde 304 sin cuerpo; si cambia, otra vez 200", async () => {
    const etag = (await get()).headers.get("etag")!;
    const same = await get(etag);
    expect(same.status).toBe(304);
    expect(await same.text()).toBe("");

    await new Promise((resolve) => setTimeout(resolve, 5)); // another millisecond, another tag
    await put({ strokes: [LINE], shared: true });
    const changed = await get(etag);
    expect(changed.status).toBe(200);
    expect((await changed.json()).strokes).toEqual([LINE]);
  });

  it("al dejar de compartir, los alumnos dejan de recibir los trazos aunque tuvieran una copia", async () => {
    const etag = (await get()).headers.get("etag")!;
    await put({ strokes: [LINE], shared: false });
    const res = await get(etag);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ shared: false });
  });

  it("guarda solo los campos del trazo", async () => {
    await put({ strokes: [{ ...LINE, extra: "<script>" }], shared: true });
    expect(await (await get()).text()).not.toContain("extra");
  });

  it.each([
    ["no es JSON", "{trazos"],
    ["le falta shared", { strokes: [] }],
    ["un color que no es de la paleta", { strokes: [{ ...LINE, color: "#ff0000" }], shared: true }],
    ["un grosor que no existe", { strokes: [{ ...LINE, size: 7 }], shared: true }],
    ["un punto sin pareja", { strokes: [{ ...LINE, points: [1, 2, 3] }], shared: true }],
    ["un punto fuera de la pizarra", { strokes: [{ ...LINE, points: [1, 2, 3, 901] }], shared: true }],
    ["números con decimales", { strokes: [{ ...LINE, points: [1.5, 2, 3, 4] }], shared: true }],
  ])("400 si %s", async (_, body) => {
    const res = await put(body);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: expect.any(String) });
  });

  it("413 si pasa de 500 KB, y no cambia la pizarra", async () => {
    const before = await (await get()).text();
    const big = { strokes: [{ ...LINE, points: Array(MAX_BYTES / 2).fill(1) }], shared: true };
    const res = await put(big);
    expect(res.status).toBe(413);
    expect(await res.json()).toEqual({ error: expect.stringContaining("demasiado llena") });
    expect(await (await get()).text()).toBe(before);
  });

  it("sin código de profesor, PUT /api/clase/pizarra no llega a la ruta: 401", async () => {
    vi.stubEnv("PROFESOR_CODIGO", "424242");
    const res = proxy(new NextRequest("http://localhost:3000/api/clase/pizarra", { method: "PUT" }));
    expect(res.status).toBe(401);
  });
});
