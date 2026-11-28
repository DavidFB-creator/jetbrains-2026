import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { normalizeOutput, runPython } from "./python";

const hasPython = (() => {
  try {
    execFileSync("python3", ["--version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

describe("runPython", () => {
  it("convierte los saltos de línea de Windows en \\n", () => {
    expect(normalizeOutput("10\r\n9\r\n¡Despegue!\r\n")).toBe("10\n9\n¡Despegue!\n");
    expect(normalizeOutput("a\rb\n")).toBe("a\nb\n");
  });

  it.skipIf(!hasPython)("devuelve la «¡» y los acentos tal cual (UTF-8)", () => {
    expect(runPython('print("¡Despegue!")\nprint("adiós")')).toBe("¡Despegue!\nadiós\n");
  });

  it.skipIf(!hasPython)("también en los errores, que van por stderr", () => {
    expect(runPython('raise ValueError("¡ojo!")')).toContain("ValueError: ¡ojo!");
  });
});
