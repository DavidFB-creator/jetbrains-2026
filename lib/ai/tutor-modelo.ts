import "server-only";
import { zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";
import { AiUnavailableError, getAiClient } from "./client";
import type { TutorModel } from "./tutor";

const replyFormat = z.object({ reply: z.string() });

/** The Tutor's model: OpenAI with structured output. Throws if the AI is not configured. */
export const openAiTutorModel: TutorModel = async (messages) => {
  const ai = getAiClient();
  if (!ai) throw new AiUnavailableError();
  const response = await ai.client.responses.create({
    model: ai.model,
    input: messages,
    text: { format: zodTextFormat(replyFormat, "tutor_reply") },
  });
  return JSON.parse(response.output_text);
};
