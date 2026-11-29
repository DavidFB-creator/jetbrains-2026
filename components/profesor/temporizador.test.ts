import { describe, expect, it } from "vitest";
import { formatTimer } from "./Temporizador";

describe("formatTimer", () => {
  it("siempre MM:SS, redondeando hacia arriba y sin negativos", () => {
    expect(formatTimer(60_000)).toBe("01:00");
    expect(formatTimer(59_001)).toBe("01:00");
    expect(formatTimer(59_000)).toBe("00:59");
    expect(formatTimer(10 * 60_000)).toBe("10:00");
    expect(formatTimer(75_000)).toBe("01:15");
    expect(formatTimer(0)).toBe("00:00");
    expect(formatTimer(-500)).toBe("00:00");
  });
});
