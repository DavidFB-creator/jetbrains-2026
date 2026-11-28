import { describe, expect, it } from "vitest";
import { formatResult, smokeSummary } from "./smoke-report";

describe("smoke-report", () => {
  it("una línea por comprobación, con su marca y su detalle", () => {
    expect(formatResult({ name: "GET /", status: "ok", detail: "200" })).toBe("✅ GET / · 200");
    expect(formatResult({ name: "GET /api/clase/mapa sin código → 401", status: "fallo", detail: "respondió 200" })).toBe(
      "❌ GET /api/clase/mapa sin código → 401 · respondió 200",
    );
    expect(formatResult({ name: "wasm", status: "omitido", detail: "" })).toBe("⏭ wasm");
  });

  it("el resumen cuenta fallos y omitidas; con cero fallos, todo bien", () => {
    expect(smokeSummary([{ name: "a", status: "ok", detail: "" }, { name: "b", status: "omitido", detail: "" }])).toEqual({
      failed: 0,
      line: "✔ La app compilada responde bien: 1 de 2 comprobaciones (1 omitida).",
    });
    expect(smokeSummary([{ name: "a", status: "ok", detail: "" }, { name: "b", status: "fallo", detail: "x" }]).failed).toBe(1);
  });
});
