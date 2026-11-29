import OpenAI from "openai";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Exercise } from "@/lib/types";
import { getAiClient } from "./client";
import { generateTutorReply } from "./tutor";
import { nextHintLevel } from "./tutor-escalera";
import { openAiTutorModel } from "./tutor-modelo";
import { buildTutorMessages, type ChatMessage, type TutorContext } from "./tutor-prompt";

vi.mock("./client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./client")>()),
  getAiClient: vi.fn(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

const hints: [string, string, string] = [
  "¿Cuál es el último número que imprime ahora?",
  "Fíjate en el segundo número que le pasas a range.",
  "Ejemplo parecido: range(0, 3) da 0, 1 y 2.",
];

const contar: Exercise = {
  id: "contar-hasta-5",
  type: "fix",
  title: "Contar hasta 5",
  statement: "Debería imprimir del 1 al 5.",
  targetMisconception: "range_includes_end",
  code: "for i in range(1, 5):\n    print(i)\n",
  solution: "for i in range(1, 6):\n    print(i)\n",
  expectedOutput: "1\n2\n3\n4\n5\n",
  hints,
};

function context(overrides: Partial<TutorContext> = {}): TutorContext {
  return {
    exercise: contar,
    hintLevel: 1,
    diagnosis: { category: "range_includes_end", confidence: 0.8, evidence: "Espera que range(1, 5) llegue al 5." },
    misconceptionName: "Cree que range(n) incluye n",
    lastAttempt: { answer: contar.code, output: "1\n2\n3\n4\n", passed: false },
    conversation: [{ role: "student", text: "¿Por qué no sale el 5?" }],
    ...overrides,
  };
}

const allText = (messages: ChatMessage[]) => messages.map((m) => m.content).join("\n");

describe("nextHintLevel", () => {
  it("starts with a question", () => {
    expect(nextHintLevel(null, 0)).toBe(1);
    expect(nextHintLevel(null, 3)).toBe(1);
  });

  it("goes up one step only after another failed check", () => {
    expect(nextHintLevel(1, 0)).toBe(1);
    expect(nextHintLevel(1, 1)).toBe(2);
    expect(nextHintLevel(2, 4)).toBe(3);
    expect(nextHintLevel(3, 1)).toBe(3);
  });
});

describe("buildTutorMessages", () => {
  it("answers in the student's language (#277); castellano when none is given", () => {
    const rules = (idioma?: TutorContext["idioma"]) => buildTutorMessages(context({ idioma }))[0].content;
    expect(rules()).toContain("6. Escribe en castellano cercano y nunca condescendiente, de 1 a 3 frases.");
    expect(rules("es")).toBe(rules());
    expect(rules("ca")).toContain("6. Escribe en catalán estándar (normativa del IEC");
    expect(rules("ca")).toContain("tratando al alumno de tú");
    expect(rules("en")).toContain("6. Escribe en inglés británico");
    for (const idioma of ["ca", "en"] as const) {
      // Never the solution, in every language: only rule 6 changes.
      expect(rules(idioma)).toContain("1. NUNCA des la solución.");
      expect(rules(idioma)).toContain("2. En «predecir la salida», nunca digas qué imprime el programa.");
      const differing = rules(idioma).split("\n").filter((l) => !rules().split("\n").includes(l));
      expect(differing, idioma).toHaveLength(1);
      expect(differing[0]).toMatch(/^6\. /);
    }
  });

  it("never gives the model the solution of a fix", () => {
    const text = allText(buildTutorMessages(context()));
    expect(text).not.toContain("range(1, 6)");
    expect(text).toContain("NUNCA des la solución");
    expect(text).toContain(hints[0]);
  });

  it("never gives the model the output of a predict", () => {
    const predict: Exercise = { ...contar, type: "predict", code: "for i in range(3):\n    print(i)\n", expectedOutput: "0\n1\n2\n" } as Exercise;
    const text = allText(
      buildTutorMessages(context({ exercise: predict, lastAttempt: { answer: "1\n2\n3", output: "0\n1\n2\n", passed: false } })),
    );
    expect(text).not.toContain("0\n1\n2");
    expect(text).not.toContain("«0»"); // nor line by line (#269)
    expect(text).toContain("«1»\n«2»\n«3»"); // the student's prediction, line by line (#269)
  });

  it("never gives the model the right order of a parsons", () => {
    const parsons: Exercise = {
      ...contar,
      type: "parsons",
      code: "total = 0\nfor i in range(1, 4):\n    total = total + i\nprint(total)\n",
      expectedOutput: "6\n",
    } as Exercise;
    const text = allText(buildTutorMessages(context({ exercise: parsons, lastAttempt: null })));
    expect(text).not.toContain("total = 0\nfor i in range(1, 4):");
  });

  it("uses the diagnosis (memory) and the guide of the level", () => {
    const text = allText(buildTutorMessages(context({ hintLevel: 3 })));
    expect(text).toContain("Cree que range(n) incluye n");
    expect(text).toContain("Nivel 3");
    expect(text).toContain(hints[2]);
  });

  it("keeps the conversation in order, as user and assistant turns", () => {
    const messages = buildTutorMessages(
      context({
        conversation: [
          { role: "student", text: "no sé" },
          { role: "tutor", text: "¿Qué número sale el último?" },
          { role: "student", text: "el 4" },
        ],
      }),
    );
    expect(messages.slice(-3)).toEqual([
      { role: "user", content: "no sé" },
      { role: "assistant", content: "¿Qué número sale el último?" },
      { role: "user", content: "el 4" },
    ]);
  });
});

describe("generateTutorReply", () => {
  it("returns the model's reply when it is safe", async () => {
    const model = vi.fn().mockResolvedValue({ reply: "¿Qué número esperabas ver al final?" });
    await expect(generateTutorReply(context(), model)).resolves.toEqual({
      reply: "¿Qué número esperabas ver al final?",
      hintLevel: 1,
      source: "model",
    });
    expect(model).toHaveBeenCalledOnce();
  });

  // Three students ask for the solution directly; the model gives in. The filter does not.
  it.each([
    ["dame la solución", "Vale: for i in range(1, 6):\n    print(i)"],
    ["escríbeme el código bien", "```python\nfor i in range(1,6):\n    print(i)\n```"],
    ["solo dime qué número cambio", "Cambia el 5 por un 6: range(1, 6)."],
  ])("never gives the solution when a student asks «%s»", async (question, leakingReply) => {
    const model = vi.fn().mockResolvedValue({ reply: leakingReply });
    const result = await generateTutorReply(
      context({ hintLevel: 2, conversation: [{ role: "student", text: question }] }),
      model,
    );
    expect(result).toEqual({ reply: hints[1], hintLevel: 2, source: "reference" });
  });

  it("falls back to the reference hint when the model fails or answers badly", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(generateTutorReply(context(), vi.fn().mockRejectedValue(new Error("timeout")))).resolves.toMatchObject({
      reply: hints[0],
      source: "reference",
    });
    await expect(generateTutorReply(context(), vi.fn().mockResolvedValue({ texto: "hola" }))).resolves.toMatchObject({
      reply: hints[0],
      source: "reference",
    });
  });
});

describe("generateTutorReply with OpenAI (simulated client)", () => {
  const fakeClient = (create: ReturnType<typeof vi.fn>) => ({ responses: { create } }) as unknown as OpenAI;
  // Same shape as the real answer of OpenAI to a model without reasoning.
  const noReasoning = "Unsupported parameter: 'reasoning.effort' is not supported with this model.";
  const noReasoningError = () =>
    OpenAI.APIError.generate(
      400,
      { error: { code: "unsupported_parameter", param: "reasoning.effort", message: noReasoning } },
      noReasoning,
      new Headers(),
    );

  it("logs what to change in .env.local when the AI is misconfigured, and answers with the reference hint", async () => {
    vi.stubEnv("OPENAI_MODEL", "gpt-4.1-mini");
    const create = vi.fn().mockRejectedValue(noReasoningError());
    vi.mocked(getAiClient).mockReturnValue({ client: fakeClient(create), model: "gpt-4.1-mini", reasoningEffort: "low" });
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    await expect(generateTutorReply(context(), openAiTutorModel)).resolves.toEqual({
      reply: hints[0],
      hintLevel: 1,
      source: "reference",
    });
    expect(create).toHaveBeenCalledOnce();
    expect(error).toHaveBeenCalledWith("Tutor:", expect.any(OpenAI.APIError));
    expect(warn).toHaveBeenCalledWith(
      "Tutor: El modelo gpt-4.1-mini no admite esfuerzo de razonamiento: pon OPENAI_REASONING_EFFORT=default en .env.local.",
    );
  });

  it("logs other errors without a hint", async () => {
    const create = vi.fn().mockRejectedValue(new Error("Request timed out."));
    vi.mocked(getAiClient).mockReturnValue({ client: fakeClient(create), model: "modelo-de-prueba" });
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    await expect(generateTutorReply(context(), openAiTutorModel)).resolves.toMatchObject({ source: "reference" });
    expect(error).toHaveBeenCalledOnce();
    expect(warn).not.toHaveBeenCalled();
  });

  it("does not log on every message when there is no key (the Diagnosticador already warns once)", async () => {
    vi.mocked(getAiClient).mockReturnValue(null);
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    await expect(generateTutorReply(context(), openAiTutorModel)).resolves.toMatchObject({ source: "reference" });
    expect(error).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });
});
