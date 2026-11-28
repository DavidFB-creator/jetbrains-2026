import "server-only";
import { zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";
import { AiUnavailableError, getAiClient, reasoningParams } from "./client";
import type { TutorModel } from "./tutor";

const replyFormat = z.object({ reply: z.string() });

/**
 * The Tutor's model: OpenAI with structured output. Throws if the AI is not
 * configured. Uses the configured reasoning effort (`low` by default): the
 * student is waiting for the reply in the chat.
 */
export const openAiTutorModel: TutorModel = async (messages) => {
  const ai = getAiClient();
  if (!ai) throw new AiUnavailableError();
  const response = await ai.client.responses.create({
    model: ai.model,
    input: messages,
    text: { format: zodTextFormat(replyFormat, "tutor_reply") },
    ...reasoningParams(ai),
  });
  return JSON.parse(response.output_text);
};
