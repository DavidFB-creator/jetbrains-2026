import "server-only";
import { z } from "zod";
import { aiErrorHint, AiUnavailableError } from "./client";
import type { HintLevel } from "./tutor-escalera";
import { revealsSolution } from "./tutor-filtro";
import { buildTutorMessages, type ChatMessage, type TutorContext } from "./tutor-prompt";

/** Calls the language model and returns its JSON answer, already parsed. Injected so tests can fake it. */
export type TutorModel = (messages: ChatMessage[]) => Promise<unknown>;

const replySchema = z.object({ reply: z.string().trim().min(1).max(1000) });

export type TutorReply = {
  reply: string;
  hintLevel: HintLevel;
  /** "model": the model's reply. "reference": the reference hint (the reply gave the answer away, or the model failed). */
  source: "model" | "reference";
};

/**
 * The Tutor's answer to the student's last message. If the model fails, or its
 * reply gives away the solution, the student gets the reference hint of the
 * level instead.
 */
export async function generateTutorReply(context: TutorContext, model: TutorModel): Promise<TutorReply> {
  const reference: TutorReply = {
    reply: context.exercise.hints[context.hintLevel - 1],
    hintLevel: context.hintLevel,
    source: "reference",
  };
  try {
    const parsed = replySchema.safeParse(await model(buildTutorMessages(context)));
    if (!parsed.success || revealsSolution(parsed.data.reply, context.exercise)) return reference;
    return { reply: parsed.data.reply, hintLevel: context.hintLevel, source: "model" };
  } catch (error) {
    logModelError(error);
    return reference;
  }
}

/** Why the model failed, in the server log, with what to change in .env.local if it is a configuration error. */
function logModelError(error: unknown): void {
  // Without a key the Diagnosticador, which runs on every message too, already warns once.
  if (error instanceof AiUnavailableError) return;
  console.error("Tutor:", error);
  const hint = aiErrorHint(error);
  if (hint) console.warn(`Tutor: ${hint}`);
}
