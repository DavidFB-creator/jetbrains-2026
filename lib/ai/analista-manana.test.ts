import type OpenAI from "openai";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getAiClient } from "@/lib/ai/client";
import type { ClassGroup } from "@/lib/clase/grupos";
import { NotEnoughDataError, normalizeWarmUp, proposeWarmUp, type WarmUpInput } from "./analista-manana";

vi.mock("@/lib/ai/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/ai/client")>()),
  getAiClient: vi.fn(),
}));

const create = vi.fn();
const fakeClient = { responses: { create } } as unknown as OpenAI;
const reply = (data: unknown) => create.mockResolvedValueOnce({ output_text: JSON.stringify(data) });

const group: ClassGroup = {
  category: "range_includes_end",
  name: "Cree que range(n) incluye n",
  students: [
    { id: "a", name: "Ana" },
    { id: "b", name: "Bruno" },
  ],
  examples: [{ studentName: "Ana", answer: "x", evidence: "Espera llegar al 5." }],
};
const input: WarmUpInput = {
  target: group,
  groups: [group],
  misconception: { id: "range_includes_end", name: group.name, description: "d", example: "e" },
};
const good = {
  enoughData: true,
  title: "¿Hasta dónde llega?",
  type: "predict",
  statement: "¿Qué imprime este programa?",
  code: "for n in range(2, 5):\n    print(n)",
  expectedOutput: "2\n3\n4",
  reason: "2 alumnos creen que range incluye el final.",
};

beforeEach(() => {
  create.mockReset();
  vi.mocked(getAiClient).mockReturnValue({ client: fakeClient, model: "modelo-de-prueba", reasoningEffort: "low" });
});

describe("normalizeWarmUp", () => {
  it("fija la categoría objetivo y termina la salida esperada con salto de línea", () => {
    const warmUp = normalizeWarmUp({ ...good, category: "off_by_one" }, "range_includes_end");
    expect(warmUp).toMatchObject({ category: "range_includes_end", type: "predict", expectedOutput: "2\n3\n4\n" });
  });

  it("si el modelo dice que no hay datos suficientes, lo dice en vez de inventar", () => {
    expect(() => normalizeWarmUp({ ...good, enoughData: false, reason: "Solo hay un error." }, "off_by_one")).toThrow(
      new NotEnoughDataError("Solo hay un error."),
    );
  });

  it("falla con campos vacíos, un tipo no permitido o un formato raro", () => {
    expect(() => normalizeWarmUp({ ...good, code: "  " }, "off_by_one")).toThrow(/vacíos/);
    expect(() => normalizeWarmUp({ ...good, expectedOutput: "" }, "off_by_one")).toThrow(/vacíos/);
    expect(() => normalizeWarmUp({ ...good, type: "write" }, "off_by_one")).toThrow(/formato/);
    expect(() => normalizeWarmUp("hola", "off_by_one")).toThrow(/formato/);
  });
});

describe("proposeWarmUp (cliente de OpenAI simulado)", () => {
  it("pide salida estructurada estricta con los datos de la clase", async () => {
    reply(good);
    const warmUp = await proposeWarmUp(input);
    expect(warmUp.title).toBe("¿Hasta dónde llega?");
    const body = create.mock.calls[0][0];
    expect(body.text.format).toMatchObject({ type: "json_schema", name: "warm_up", strict: true });
    expect(body.reasoning).toEqual({ effort: "low" });
    expect(body.input).toContain("Alumnos con este error ahora mismo: 2");
    expect(body.input).toContain("Espera llegar al 5.");
  });

  it("sin esfuerzo de razonamiento configurado no envía reasoning (modelos sin razonamiento)", async () => {
    vi.mocked(getAiClient).mockReturnValue({ client: fakeClient, model: "modelo-de-prueba" });
    reply(good);
    await proposeWarmUp(input);
    expect(create.mock.calls[0][0]).not.toHaveProperty("reasoning");
  });

  it("falla si la IA no está configurada, sin llamar a OpenAI", async () => {
    vi.mocked(getAiClient).mockReturnValue(null);
    await expect(proposeWarmUp(input)).rejects.toThrow(/OPENAI_API_KEY/);
    expect(create).not.toHaveBeenCalled();
  });
});
