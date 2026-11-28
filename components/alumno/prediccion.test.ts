import { describe, expect, it, vi } from "vitest";
import type { RunResult } from "@/lib/pyodide";
import { checkPrediction, type RealOutput } from "./prediccion";

const input = { exerciseId: "predecir-range-3", prediction: "0\n1\n2" };
const ran: RunResult = { output: "0\n1\n2\n", error: null, timedOut: false };

function deps(run: () => Promise<RunResult>, passed = true) {
  const seen: RealOutput[] = [];
  return {
    seen,
    run,
    save: vi.fn().mockResolvedValue({ ok: true, passed }),
    onRealOutput: (real: RealOutput) => seen.push(real),
  };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("checkPrediction", () => {
  it("gives the server's verdict while Pyodide is still loading", async () => {
    const d = deps(() => new Promise<RunResult>(() => undefined)); // never loads
    await expect(checkPrediction(input, d)).resolves.toEqual({ ok: true, passed: true });
    expect(d.seen).toEqual([{ kind: "running" }]);
  });

  it("gives the verdict when Pyodide cannot load, and says the real output is not available", async () => {
    const d = deps(() => Promise.reject(new Error("No se ha podido cargar Python: NetworkError")), false);
    await expect(checkPrediction(input, d)).resolves.toEqual({ ok: true, passed: false });
    await flush();
    expect(d.seen).toEqual([{ kind: "running" }, { kind: "failed" }]);
  });

  it("saves the prediction for the server to decide, without output", async () => {
    const d = deps(() => Promise.resolve(ran));
    await checkPrediction(input, d);
    expect(d.save).toHaveBeenCalledWith({
      exerciseId: "predecir-range-3",
      answer: "0\n1\n2",
      output: "",
      passed: false,
      timedOut: false,
    });
  });

  it("shows the real output when the program runs", async () => {
    const d = deps(() => Promise.resolve(ran), false);
    await checkPrediction(input, d);
    await flush();
    expect(d.seen).toEqual([{ kind: "running" }, { kind: "ran", result: ran }]);
  });
});
