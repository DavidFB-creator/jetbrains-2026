// «Levantar la mano» and «Sacar a alguien» (#219): pure part, no database. lib/db/schema.ts
// doesn't need anything from here; the server part is ./manos-servidor.ts.

/** A raised hand goes down by itself after this time. */
export const HAND_EXPIRY_MS = 30 * 60_000;

export type RaisedHand = { studentId: string; name: string; since: Date };

/** A hand counts while it is not lowered and was raised less than 30 minutes ago. */
export function isHandUp(hand: { createdAt: Date; loweredAt: Date | null }, now: Date): boolean {
  return hand.loweredAt === null && now.getTime() - hand.createdAt.getTime() < HAND_EXPIRY_MS;
}

export const NOBODY_RAISED = "Nadie ha levantado la mano.";

/**
 * «Sacar a alguien»: one of those with their hand up, never anyone else in the class.
 * `random` returns a number in [0, 1) (Math.random in the panel; fixed in the tests).
 */
export function pickRaisedHand<T extends { studentId: string }>(
  hands: readonly T[],
  random: () => number = Math.random,
): { ok: true; hand: T } | { ok: false; message: string } {
  if (hands.length === 0) return { ok: false, message: NOBODY_RAISED };
  const i = Math.min(hands.length - 1, Math.floor(random() * hands.length));
  return { ok: true, hand: hands[i] };
}
