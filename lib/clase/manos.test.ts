import { describe, expect, it } from "vitest";
import { HAND_EXPIRY_MS, isHandUp, NOBODY_RAISED, pickRaisedHand } from "./manos";

describe("pickRaisedHand («Sacar a alguien»)", () => {
  const hands = [{ studentId: "ana" }, { studentId: "bruno" }, { studentId: "carla" }];

  it("nunca elige a quien no tiene la mano levantada, con cualquier número al azar", () => {
    const allowed = new Set(hands.map((h) => h.studentId));
    for (const r of [0, 0.1, 0.33, 0.34, 0.5, 0.66, 0.67, 0.99, 0.999999]) {
      const picked = pickRaisedHand(hands, () => r);
      expect(picked.ok && allowed.has(picked.hand.studentId)).toBe(true);
    }
    // And over many real draws, only those three ever come out (the class has more students).
    const seen = new Set<string>();
    for (let i = 0; i < 500; i++) {
      const picked = pickRaisedHand(hands);
      if (picked.ok) seen.add(picked.hand.studentId);
    }
    expect([...seen].sort()).toEqual(["ana", "bruno", "carla"]);
  });

  it("con 0 manos dice «Nadie ha levantado la mano»", () => {
    expect(pickRaisedHand([])).toEqual({ ok: false, message: "Nadie ha levantado la mano." });
    expect(NOBODY_RAISED).toBe("Nadie ha levantado la mano.");
  });
});

describe("isHandUp", () => {
  const now = new Date(2026, 10, 30, 12, 0);
  it("baja sola a los 30 minutos, o cuando alguien la baja", () => {
    expect(isHandUp({ createdAt: new Date(now.getTime() - HAND_EXPIRY_MS + 1000), loweredAt: null }, now)).toBe(true);
    expect(isHandUp({ createdAt: new Date(now.getTime() - HAND_EXPIRY_MS), loweredAt: null }, now)).toBe(false);
    expect(isHandUp({ createdAt: now, loweredAt: now }, now)).toBe(false);
  });
});
