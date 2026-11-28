// The hint ladder: 1) a question, 2) where to look, 3) a similar example.

export type HintLevel = 1 | 2 | 3;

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
