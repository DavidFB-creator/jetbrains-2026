import { describe, expect, it } from "vitest";
import { normalizeOutput, outputsMatch } from "./compare";

describe("outputsMatch (comprobar predict, fix y parsons)", () => {
  it("ignora los espacios y saltos de línea del final", () => {
    expect(outputsMatch("0\n1\n2", "0\n1\n2\n")).toBe(true);
    expect(outputsMatch("0  \n1\t\n2   \n\n\n", "0\n1\n2\n")).toBe(true);
  });

  it("ignora los finales de línea de Windows", () => {
    expect(outputsMatch("0\r\n1\r\n2\r\n", "0\n1\n2\n")).toBe(true);
  });

  it("no ignora los espacios del principio ni las líneas vacías intermedias", () => {
    expect(outputsMatch(" 0\n1\n2", "0\n1\n2\n")).toBe(false);
    expect(outputsMatch("0\n\n1\n2", "0\n1\n2\n")).toBe(false);
  });

  it("distingue salidas distintas", () => {
    expect(outputsMatch("1\n2\n3\n4\n5", "1\n2\n3\n4\n")).toBe(false);
    expect(outputsMatch("", "0\n")).toBe(false);
  });

  it("normaliza a líneas sin espacios finales", () => {
    expect(normalizeOutput("a  \r\nb \n\n")).toBe("a\nb");
  });
});
