// The hint ladder: 1) a question, 2) where to look, 3) a similar example.

export type HintLevel = 1 | 2 | 3;

/** After a failure the Tutor asks before it hints. Saved (without level) when the student answers it. */
export const TUTOR_OPENING = "Parece que todavía no sale. ¿Qué crees que está pasando?";

/** The same opening in each language (#272): the chat shows it, and the Tutor saves it, in the student's. */
export const TUTOR_OPENING_IDIOMA = {
  es: TUTOR_OPENING,
  ca: "Sembla que encara no surt. Què creus que està passant?",
  en: "Looks like it isn't working yet. What do you think is going on?",
} as const;

/**
 * Level for the Tutor's next reply. It starts at 1 and only goes up, one step
 * at a time, when the student is still stuck: they have checked again and
 * failed since the last hint. Talking without trying again keeps the level.
 */
export function nextHintLevel(lastLevel: HintLevel | null, failedAttemptsSinceLastHint: number): HintLevel {
  if (lastLevel === null) return 1;
  if (failedAttemptsSinceLastHint > 0) return Math.min(3, lastLevel + 1) as HintLevel;
  return lastLevel;
}
