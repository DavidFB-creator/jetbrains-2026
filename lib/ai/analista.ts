import "server-only";
import { zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";
import { AiUnavailableError, getAiClient, reasoningParams } from "@/lib/ai/client";
import type { GroupExample } from "@/lib/clase/grupos";
import type { ExplanationOption, ExplanationStyle, Misconception } from "@/lib/types";
import { NOMBRE_APP } from "@/lib/marca";

/** Every proposal offers these styles, in this order. The teacher picks; the AI never does. */
export const EXPLANATION_STYLES: readonly ExplanationStyle[] = ["analogia", "dibujo", "ejemplo"];
export const MIN_OPTIONS = 2;
const MAX_OPTION_TEXT = 2_000;
const MAX_EXAMPLE_TEXT = 1_000;

export type ExplanationsInput = {
  misconception: Misconception;
  studentCount: number;
  examples: GroupExample[]; // recent answers of the group, for context
};

// What the model must return (strict JSON schema): one text per style, so the
// styles are always distinct. An empty text means «no good option in this style».
const modelSchema = z.object({ analogia: z.string(), dibujo: z.string(), ejemplo: z.string() });

export class ExplanationsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ExplanationsError";
  }
}

const INSTRUCTIONS = `Eres el Analista de clase de ${NOMBRE_APP}, una herramienta para clases de programación en Python (bucles y range).
Hablas con el profesor, no con los alumnos. Varios alumnos comparten la misma idea equivocada y el profesor quiere volver a explicarla a la clase.

Propón tres formas distintas de volver a explicarla, una por estilo:
- analogia: una comparación con algo cotidiano que haga ver por qué la idea es equivocada.
- dibujo: un esquema que el profesor pueda copiar en la pizarra. Descríbelo o dibújalo en ASCII (usa saltos de línea; máximo unas 12 líneas).
- ejemplo: un ejemplo de código corto y NUEVO, con lo que imprime, que deje ver el error.

Reglas:
1. En castellano, cercano y claro, sin condescendencia. Cada opción, de 2 a 6 frases (el dibujo puede ser algo más largo).
2. No copies ni corrijas el código de los ejercicios de la clase: los alumnos todavía los están resolviendo. Usa ejemplos distintos.
3. No digas al profesor qué opción elegir ni qué tiene que hacer: solo propones; decide él.
4. Si un estilo no encaja con este error, deja ese campo vacío.`;

/** Asks the model for 2–3 explanations of different styles. Throws if the AI is not configured or the answer is unusable. */
export async function proposeExplanations(input: ExplanationsInput): Promise<ExplanationOption[]> {
  const ai = getAiClient();
  if (!ai) throw new AiUnavailableError();

  const response = await ai.client.responses.create({
    model: ai.model,
    ...reasoningParams(ai),
    instructions: INSTRUCTIONS,
    input: buildPrompt(input),
    text: { format: zodTextFormat(modelSchema, "explanations") },
  });

  return normalizeExplanations(JSON.parse(response.output_text));
}

/**
 * Validates the model's answer: one option per non-empty style, in a fixed order,
 * so styles never repeat. Throws if fewer than MIN_OPTIONS remain.
 */
export function normalizeExplanations(raw: unknown): ExplanationOption[] {
  const parsed = modelSchema.partial().safeParse(raw);
  if (!parsed.success) throw new ExplanationsError("La respuesta del Analista no tiene el formato esperado.");
  const options = EXPLANATION_STYLES.flatMap((style) => {
    const text = cleanText(parsed.data[style] ?? "");
    return text ? [{ style, text }] : [];
  });
  if (options.length < MIN_OPTIONS) {
    throw new ExplanationsError(`El Analista ha propuesto menos de ${MIN_OPTIONS} explicaciones.`);
  }
  return options;
}

// Keeps line breaks (the drawing needs them) but trims each line's end and blank runs.
// A Markdown fence around the whole text (```text … ```) is dropped: the panel shows the
// text as it is, and the teacher saw a literal «```text» above the drawing (#160).
function cleanText(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/^\s*```[\w-]*\n([\s\S]*?)\n```\s*$/, "$1")
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, MAX_OPTION_TEXT);
}

function buildPrompt({ misconception, studentCount, examples }: ExplanationsInput): string {
  const cut = (text: string) => (text.length > MAX_EXAMPLE_TEXT ? `${text.slice(0, MAX_EXAMPLE_TEXT)}\n[…recortado]` : text);
  return [
    `## Idea equivocada (${misconception.id}): ${misconception.name}`,
    misconception.description,
    `Ejemplo típico: ${misconception.example}`,
    `## Alumnos con esta idea ahora mismo: ${studentCount}`,
    `## Respuestas recientes de esos alumnos (no las corrijas ni las copies)\n${
      examples.map((e) => `- Evidencia: ${e.evidence}\n${cut(e.answer) || "(sin respuesta guardada)"}`).join("\n") ||
      "(ninguna)"
    }`,
  ].join("\n\n");
}
