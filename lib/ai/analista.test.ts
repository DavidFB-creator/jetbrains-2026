import type OpenAI from "openai";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getAiClient } from "@/lib/ai/client";
import { normalizeExplanations, proposeExplanations, type ExplanationsInput } from "./analista";

vi.mock("@/lib/ai/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/ai/client")>()),
  getAiClient: vi.fn(),
}));

// Simulated OpenAI client: only responses.create, returning what the test says.
const create = vi.fn();
const fakeClient = { responses: { create } } as unknown as OpenAI;
const reply = (data: unknown) => create.mockResolvedValueOnce({ output_text: JSON.stringify(data) });

const input: ExplanationsInput = {
  misconception: {
    id: "range_includes_end",
    name: "Cree que range(n) incluye n",
    description: "Piensa que el último número también se recorre.",
    example: "range(1, 5) imprime del 1 al 4.",
  },
  studentCount: 3,
  examples: [{ studentName: "Ana", answer: "for i in range(1, 5):\n    print(i)", evidence: "Espera llegar al 5." }],
};

beforeEach(() => {
  create.mockReset();
  vi.mocked(getAiClient).mockReturnValue({ client: fakeClient, model: "modelo-de-prueba", reasoningEffort: "low" });
});

describe("normalizeExplanations", () => {
  it("devuelve una opción por estilo, en orden fijo y sin repetir estilos", () => {
    const options = normalizeExplanations({ ejemplo: "E", analogia: "A", dibujo: "D" });
    expect(options).toEqual([
      { style: "analogia", text: "A" },
      { style: "dibujo", text: "D" },
      { style: "ejemplo", text: "E" },
    ]);
  });

  it("quita los estilos vacíos y se queda con 2", () => {
    expect(normalizeExplanations({ analogia: "A", dibujo: "   ", ejemplo: "E" }).map((o) => o.style)).toEqual([
      "analogia",
      "ejemplo",
    ]);
  });

  it("falla con menos de 2 opciones o con un formato raro", () => {
    expect(() => normalizeExplanations({ analogia: "A", dibujo: "", ejemplo: "" })).toThrow(/menos de 2/);
    expect(() => normalizeExplanations({ analogia: 3 })).toThrow(/formato/);
    expect(() => normalizeExplanations("hola")).toThrow(/formato/);
  });

  it("conserva los saltos de línea del dibujo pero limpia los espacios sobrantes", () => {
    const [, dibujo] = normalizeExplanations({ analogia: "A", dibujo: "\n  0 1 2 3 4   \r\n  ^       ^\n\n\n\nfin  ", ejemplo: "E" });
    expect(dibujo.text).toBe("0 1 2 3 4\n  ^       ^\n\nfin");
  });

  it("quita un bloque de Markdown que envuelve todo el texto, pero no las comillas de dentro", () => {
    const [, dibujo, ejemplo] = normalizeExplanations({
      analogia: "A",
      dibujo: "```text\nrange(3, 7)\n  3 4 5 6 | 7\n```",
      ejemplo: "Mira `range(3)` y luego ```esto```",
    });
    expect(dibujo.text).toBe("range(3, 7)\n  3 4 5 6 | 7");
    expect(ejemplo.text).toBe("Mira `range(3)` y luego ```esto```");
  });
});

describe("proposeExplanations (cliente de OpenAI simulado)", () => {
  it("pide salida estructurada estricta y pasa el error y los ejemplos del grupo", async () => {
    reply({ analogia: "Como un ascensor…", dibujo: "0 1 2 3 4 | 5", ejemplo: "range(3) → 0 1 2" });
    const options = await proposeExplanations(input);

    expect(options).toHaveLength(3);
    const body = create.mock.calls[0][0];
    expect(body.model).toBe("modelo-de-prueba");
    expect(body.text.format).toMatchObject({ type: "json_schema", name: "explanations", strict: true });
    expect(body.reasoning).toEqual({ effort: "low" });
    expect(body.input).toContain("Cree que range(n) incluye n");
    expect(body.input).toContain("Espera llegar al 5.");
    expect(body.instructions).toMatch(/decide él/);
  });

  it("sin esfuerzo de razonamiento configurado no envía reasoning (modelos sin razonamiento)", async () => {
    vi.mocked(getAiClient).mockReturnValue({ client: fakeClient, model: "modelo-de-prueba" });
    reply({ analogia: "A", dibujo: "D", ejemplo: "E" });
    await proposeExplanations(input);
    expect(create.mock.calls[0][0]).not.toHaveProperty("reasoning");
  });

  it("falla si la IA no está configurada, sin llamar a OpenAI", async () => {
    vi.mocked(getAiClient).mockReturnValue(null);
    await expect(proposeExplanations(input)).rejects.toThrow(/OPENAI_API_KEY/);
    expect(create).not.toHaveBeenCalled();
  });
});
