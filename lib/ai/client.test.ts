import OpenAI from "openai";
import { afterEach, describe, expect, it, vi } from "vitest";
import { aiErrorHint } from "./client";

// Same shapes as the real OpenAI answers (checked with the hackathon key).
const apiError = (status: number, error: { code: string | null; param: string | null }, message: string) =>
  OpenAI.APIError.generate(status, { error: { ...error, message, type: "invalid_request_error" } }, message, new Headers());

describe("aiErrorHint", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("modelo sin razonamiento: pide OPENAI_REASONING_EFFORT=default", () => {
    vi.stubEnv("OPENAI_MODEL", "gpt-4.1-mini");
    const error = apiError(
      400,
      { code: "unsupported_parameter", param: "reasoning.effort" },
      "Unsupported parameter: 'reasoning.effort' is not supported with this model.",
    );
    expect(aiErrorHint(error)).toMatch(/gpt-4\.1-mini.*OPENAI_REASONING_EFFORT=default/);
  });

  it("modelo sin acceso (403) o inexistente (404): pide cambiar OPENAI_MODEL", () => {
    vi.stubEnv("OPENAI_MODEL", "gpt-6-luna");
    const noAccess = apiError(403, { code: "model_not_found", param: null }, "Project does not have access to model");
    const missing = apiError(404, { code: "model_not_found", param: null }, "The model does not exist");
    expect(aiErrorHint(noAccess)).toMatch(/gpt-6-luna.*OPENAI_MODEL/);
    expect(aiErrorHint(missing)).toMatch(/OPENAI_MODEL/);
  });

  it("clave rechazada (401): pide revisar OPENAI_API_KEY", () => {
    expect(aiErrorHint(apiError(401, { code: "invalid_api_key", param: null }, "Incorrect API key"))).toMatch(
      /OPENAI_API_KEY/,
    );
  });

  it("otros errores no tienen pista", () => {
    expect(aiErrorHint(apiError(500, { code: null, param: null }, "Server error"))).toBeNull();
    expect(aiErrorHint(new Error("cualquier cosa"))).toBeNull();
  });
});
