import type OpenAI from "openai";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AiUnavailableError, getAiClient } from "./client";
import { openAiTutorModel } from "./tutor-modelo";

vi.mock("./client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./client")>()),
  getAiClient: vi.fn(),
}));

// Simulated OpenAI client: only responses.create.
const create = vi.fn();
const fakeClient = { responses: { create } } as unknown as OpenAI;
const messages = [{ role: "user" as const, content: "¿por qué no sale el 5?" }];

beforeEach(() => {
  create.mockReset().mockResolvedValue({ output_text: JSON.stringify({ reply: "¿Qué número sale el último?" }) });
});

describe("openAiTutorModel", () => {
  it("sends the configured reasoning effort", async () => {
    vi.mocked(getAiClient).mockReturnValue({ client: fakeClient, model: "modelo-de-prueba", reasoningEffort: "low" });
    await expect(openAiTutorModel(messages)).resolves.toEqual({ reply: "¿Qué número sale el último?" });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ model: "modelo-de-prueba", input: messages, reasoning: { effort: "low" } }),
    );
  });

  it("does not send reasoning when it is not configured (non-reasoning models)", async () => {
    vi.mocked(getAiClient).mockReturnValue({ client: fakeClient, model: "gpt-4.1-mini" });
    await openAiTutorModel(messages);
    expect(create.mock.calls[0][0]).not.toHaveProperty("reasoning");
  });

  it("throws when the AI is not configured", async () => {
    vi.mocked(getAiClient).mockReturnValue(null);
    await expect(openAiTutorModel(messages)).rejects.toBeInstanceOf(AiUnavailableError);
    expect(create).not.toHaveBeenCalled();
  });
});
