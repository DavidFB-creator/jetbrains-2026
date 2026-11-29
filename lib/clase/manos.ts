// «Levantar la mano» and «Sacar a alguien» (#219): pure part, no database. lib/db/schema.ts
// doesn't need anything from here; the server part is ./manos-servidor.ts.

/** A raised hand goes down by itself after this time. */
export const HAND_EXPIRY_MS = 30 * 60_000;

/**
 * Once the student's page has said it is open (seenAt), the hand also goes down if it stops
 * saying so for this long: the student has left. The page says it every 20 s; a background tab
 * may slow that to about once a minute, hence the margin.
 */
export const HAND_PRESENCE_MS = 90_000;

export type RaisedHand = { studentId: string; name: string; since: Date };

/**
 * A hand counts while it is not lowered, was raised less than 30 minutes ago and, if the student's
 * page has been sending signs of life, the last one is recent (the student has not left).
 */
export function isHandUp(hand: { createdAt: Date; loweredAt: Date | null; seenAt?: Date | null }, now: Date): boolean {
  return (
    hand.loweredAt === null &&
    now.getTime() - hand.createdAt.getTime() < HAND_EXPIRY_MS &&
    (hand.seenAt == null || now.getTime() - hand.seenAt.getTime() < HAND_PRESENCE_MS)
  );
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
