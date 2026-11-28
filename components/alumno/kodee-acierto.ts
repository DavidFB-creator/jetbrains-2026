// Which Kodee accompanies a correct answer (#197): the first exercise solved, half of them, all
// of them, or any other one. It only keeps the student company: no points, no comparisons.
import type { KodeePose } from "@/components/ui/kodee";

export function poseAcierto({
  solvedBefore,
  total,
  alreadySolved,
  othersLeft,
}: {
  /** Exercises the student had solved before this answer. */
  solvedBefore: number;
  total: number;
  /** This one was already solved (the student came back to it). */
  alreadySolved: boolean;
  /** There is still some other exercise to solve. */
  othersLeft: boolean;
}): KodeePose {
  const now = solvedBefore + (alreadySolved ? 0 : 1);
  if (!othersLeft || now >= total) return "bailando"; // Dancing: all done
  if (alreadySolved) return "contento";
  if (now === 1) return "alegre"; // Joyful: the first one
  if (now === Math.ceil(total / 2)) return "saltando-1"; // Jumping: half of them
  return "contento"; // Happy
}
