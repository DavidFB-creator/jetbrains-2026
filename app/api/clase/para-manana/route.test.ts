import OpenAI from "openai";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { proposeWarmUp, NotEnoughDataError, type WarmUp } from "@/lib/ai/analista-manana";
import { AiUnavailableError } from "@/lib/ai/client";
import { getClassGroups } from "@/lib/clase/datos";
import type { ClassGroup } from "@/lib/clase/grupos";
import { getLatestPlan } from "@/lib/clase/para-manana";
import { pushTestSchema } from "@/lib/db/testing";
import { PATCH, POST } from "./route";

vi.mock("@/lib/ai/analista-manana", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/ai/analista-manana")>()),
  proposeWarmUp: vi.fn(),
}));
vi.mock("@/lib/clase/datos", () => ({ getClassGroups: vi.fn() }));
vi.mock("@/lib/exercises", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/exercises")>()),
  getMisconceptions: vi.fn(async () => [
    { id: "range_includes_end", name: "Cree que range(n) incluye n", description: "…", example: "range(5)" },
    { id: "off_by_one", name: "Se pasa o se queda corto por uno", description: "…", example: "<=" },
  ]),
}));

const group = (category: ClassGroup["category"], students: number): ClassGroup => ({
  category,
  name: category,
  students: Array.from({ length: students }, (_, i) => ({ id: `${category}-${i}`, name: `Alumno ${i}` })),
  examples: [],
});

const WARM_UP: WarmUp = {
  category: "range_includes_end",
  title: "¿Hasta dónde llega?",
  type: "predict",
  statement: "¿Qué imprime este programa?",
  code: "for n in range(2, 5):\n    print(n)",
  expectedOutput: "2\n3\n4\n",
  reason: "3 alumnos creen que range incluye el final.",
};

const patch = (body: unknown) =>
  PATCH(
    new Request("http://localhost/api/clase/para-manana", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

beforeAll(async () => {
  await pushTestSchema();
});

beforeEach(() => {
  vi.mocked(proposeWarmUp).mockReset().mockResolvedValue(WARM_UP);
  vi.mocked(getClassGroups).mockReset().mockResolvedValue([group("range_includes_end", 3), group("off_by_one", 1)]);
});

describe("POST /api/clase/para-manana", () => {
  it("propone para el grupo más grande y lo guarda como borrador", async () => {
    const res = await POST();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ id: expect.any(Number), proposal: WARM_UP });
    expect(vi.mocked(proposeWarmUp).mock.calls[0][0]).toMatchObject({
      target: { category: "range_includes_end" },
      misconception: { id: "range_includes_end" },
    });
    expect(await getLatestPlan()).toEqual({ id: body.id, proposal: WARM_UP, status: "draft", teacherNotes: null });
  });

  it("con pocos datos lo dice (422) sin llamar a la IA ni guardar nada", async () => {
    const before = await getLatestPlan();
    for (const groups of [[], [group("off_by_one", 1)]]) {
      vi.mocked(getClassGroups).mockResolvedValueOnce(groups);
      const res = await POST();
      expect(res.status).toBe(422);
      expect((await res.json()).error).toMatch(/datos|errores diagnosticados/);
    }
    expect(proposeWarmUp).not.toHaveBeenCalled();
    expect(await getLatestPlan()).toEqual(before);
  });

  it("si el Analista dice que no hay datos suficientes, también responde 422 con su motivo", async () => {
    vi.mocked(proposeWarmUp).mockRejectedValueOnce(new NotEnoughDataError("Las evidencias se contradicen."));
    const res = await POST();
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ error: "Las evidencias se contradicen." });
  });

  it("503 sin IA configurada y 502 si la IA falla", async () => {
    vi.mocked(proposeWarmUp).mockRejectedValueOnce(new AiUnavailableError());
    expect((await POST()).status).toBe(503);
    vi.mocked(proposeWarmUp).mockRejectedValueOnce(new Error("timeout"));
    expect((await POST()).status).toBe(502);
  });
});

describe("POST /api/clase/para-manana: errores de configuración de la IA", () => {
  afterEach(() => vi.restoreAllMocks()); // console spies
  it("deja en el log qué cambiar en .env.local y el profesor ve el mismo error de siempre", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const message = "The model `modelo-de-prueba` does not exist or you do not have access to it.";
    vi.mocked(proposeWarmUp).mockRejectedValueOnce(
      OpenAI.APIError.generate(404, { error: { code: "model_not_found", message } }, message, new Headers()),
    );

    const res = await POST();
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({
      error: "La IA no ha podido proponer el calentamiento. Puedes volver a intentarlo.",
    });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("cambia OPENAI_MODEL"));
  });
});

describe("PATCH /api/clase/para-manana", () => {
  const create = async () => (await (await POST()).json()).id as number;

  it("editar y aprobar se guarda", async () => {
    const id = await create();
    expect(await (await patch({ id, status: "draft", teacherNotes: "  Cambio el 5 por un 6.  " })).json()).toEqual({
      ok: true,
    });
    expect(await getLatestPlan()).toMatchObject({ id, status: "draft", teacherNotes: "Cambio el 5 por un 6." });

    await patch({ id, status: "approved" }); // without teacherNotes: they are kept
    expect(await getLatestPlan()).toMatchObject({ id, status: "approved", teacherNotes: "Cambio el 5 por un 6." });
  });

  it("descartar se guarda y unas notas vacías se borran", async () => {
    const id = await create();
    await patch({ id, status: "discarded", teacherNotes: "algo" });
    await patch({ id, status: "discarded", teacherNotes: "   " });
    expect(await getLatestPlan()).toMatchObject({ id, status: "discarded", teacherNotes: null });
  });

  it("400 con datos no válidos y 404 si la propuesta no existe", async () => {
    const id = await create();
    expect((await patch("{no-json")).status).toBe(400);
    expect((await patch({ id, status: "applied" })).status).toBe(400);
    expect((await patch({ id: "1", status: "approved" })).status).toBe(400);
    expect((await patch({ id: 999_999, status: "approved" })).status).toBe(404);
    expect(await getLatestPlan()).toMatchObject({ id, status: "draft" });
  });
});
