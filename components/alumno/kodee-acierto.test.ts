import { describe, expect, it } from "vitest";
import { poseAcierto } from "./kodee-acierto";

describe("poseAcierto (#197)", () => {
  const base = { total: 8, alreadySolved: false, othersLeft: true };

  it("el primer ejercicio resuelto: Joyful", () => {
    expect(poseAcierto({ ...base, solvedBefore: 0 })).toBe("alegre");
  });

  it("al llegar a la mitad: Jumping; en los demás: Happy", () => {
    expect(poseAcierto({ ...base, solvedBefore: 3 })).toBe("saltando-1");
    expect(poseAcierto({ ...base, solvedBefore: 1 })).toBe("contento");
    expect(poseAcierto({ ...base, solvedBefore: 5 })).toBe("contento");
    expect(poseAcierto({ ...base, total: 7, solvedBefore: 3 })).toBe("saltando-1"); // ceil(7 / 2) = 4
  });

  it("si ya no queda ninguno por resolver: Dancing", () => {
    expect(poseAcierto({ ...base, solvedBefore: 7, othersLeft: false })).toBe("bailando");
    expect(poseAcierto({ ...base, solvedBefore: 8, alreadySolved: true, othersLeft: false })).toBe("bailando");
  });

  it("volver a resolver uno que ya estaba resuelto no cuenta como un logro nuevo", () => {
    expect(poseAcierto({ ...base, solvedBefore: 1, alreadySolved: true })).toBe("contento");
    expect(poseAcierto({ ...base, solvedBefore: 4, alreadySolved: true })).toBe("contento");
  });
});
