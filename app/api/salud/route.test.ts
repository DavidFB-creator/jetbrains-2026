import OpenAI from "openai";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getAiClient } from "@/lib/ai/client";
import { dbClient } from "@/lib/db";
import { getExercises, getMisconceptions } from "@/lib/exercises";
import { GET } from "./route";

vi.mock("@/lib/ai/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/ai/client")>()),
  getAiClient: vi.fn(),
}));
vi.mock("@/lib/exercises", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/exercises")>()),
  getExercises: vi.fn(),
  getMisconceptions: vi.fn(),
}));

const KEY = "sk-proj-NO-SE-PUEDE-MOSTRAR-1234";
const create = vi.fn();
const fakeClient = { responses: { create } } as unknown as OpenAI;

const get = (query = "") => GET(new Request(`http://localhost/api/salud${query}`));
const apiError = (status: number, error: { code: string | null; param: string | null }, msg: string) =>
  OpenAI.APIError.generate(status, { error: { ...error, message: msg } }, msg, new Headers());

let logged: string[] = [];

beforeEach(() => {
  vi.stubEnv("OPENAI_API_KEY", KEY);
  vi.stubEnv("OPENAI_MODEL", "gpt-5.6-luna");
  create.mockReset();
  vi.mocked(getAiClient).mockReturnValue({ client: fakeClient, model: "gpt-5.6-luna", reasoningEffort: "low" });
  vi.mocked(getExercises).mockResolvedValue(new Array(8).fill({}));
  vi.mocked(getMisconceptions).mockResolvedValue(new Array(6).fill({}));
  logged = [];
  for (const level of ["log", "info", "warn", "error"] as const) {
    vi.spyOn(console, level).mockImplementation((...args) => void logged.push(args.map(String).join(" ")));
  }
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("GET /api/salud", () => {
  it("sin ?ia=1: estado de cada pieza en menos de 100 ms, sin llamar a OpenAI y sin la clave", async () => {
    const start = performance.now();
    const res = await get();
    const ms = performance.now() - start;

    expect(res.status).toBe(200);
    const text = await res.text();
    expect(JSON.parse(text)).toEqual({
      ok: true,
      db: "ok",
      ejercicios: 8,
      errores: 6,
      ia: { configurada: true, modelo: "gpt-5.6-luna", esfuerzo: "low" },
    });
    expect(ms).toBeLessThan(100);
    expect(create).not.toHaveBeenCalled();
    expect(text).not.toContain(KEY);
    expect(logged.join("\n")).not.toContain(KEY);
  });

  it("con un JSON de ejercicio roto: ok false, el mensaje del error y 200 igualmente", async () => {
    vi.mocked(getExercises).mockRejectedValueOnce(new Error("roto.json no es un ejercicio válido"));
    const res = await get();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(false);
    expect(json.ejercicios).toContain("roto.json");
    expect(json.errores).toBe(6);
  });

  it("si la base de datos falla: ok false con el motivo", async () => {
    vi.spyOn(dbClient, "execute").mockRejectedValueOnce(new Error("SQLITE_CANTOPEN"));
    const json = await (await get()).json();
    expect(json).toMatchObject({ ok: false, db: "SQLITE_CANTOPEN" });
  });

  it("con ?ia=1: una llamada mínima con el esfuerzo configurado y un timeout corto; mide el tiempo", async () => {
    create.mockResolvedValueOnce({ status: "completed", output_text: "ok" });
    const json = await (await get("?ia=1")).json();

    expect(json.ok).toBe(true);
    expect(json.ia).toMatchObject({ configurada: true, responde: true, ms: expect.any(Number) });
    const [body, options] = create.mock.calls[0];
    expect(body).toMatchObject({ model: "gpt-5.6-luna", reasoning: { effort: "low" } });
    expect(options).toEqual({ timeout: 8_000, maxRetries: 0 });
  });

  it("con ?ia=1 y un modelo sin acceso: responde false con la pista de aiErrorHint", async () => {
    vi.stubEnv("OPENAI_MODEL", "gpt-6-luna");
    vi.mocked(getAiClient).mockReturnValue({ client: fakeClient, model: "gpt-6-luna", reasoningEffort: "low" });
    create.mockRejectedValueOnce(apiError(403, { code: "model_not_found", param: null }, "no access to gpt-6-luna"));

    const json = await (await get("?ia=1")).json();
    expect(json.ok).toBe(false);
    expect(json.ia).toMatchObject({ responde: false, pista: expect.stringContaining("OPENAI_MODEL") });
  });

  it("un 401 que cita la clave no la saca ni en la respuesta ni en el log", async () => {
    create.mockRejectedValueOnce(
      apiError(401, { code: "invalid_api_key", param: null }, `Incorrect API key provided: ${KEY}.`),
    );
    const res = await get("?ia=1");
    const text = await res.text();
    expect(JSON.parse(text).ia).toMatchObject({ responde: false, pista: expect.stringContaining("OPENAI_API_KEY") });
    expect(text).not.toContain(KEY);
    expect(logged.join("\n")).not.toContain(KEY);
  });

  it("sin IA configurada: ok false y, aunque pidas ?ia=1, no llama a nadie", async () => {
    vi.mocked(getAiClient).mockReturnValue(null);
    const json = await (await get("?ia=1")).json();
    expect(json.ok).toBe(false);
    expect(json.ia).toEqual({ configurada: false, modelo: "gpt-5.6-luna", esfuerzo: null });
    expect(create).not.toHaveBeenCalled();
  });
});
