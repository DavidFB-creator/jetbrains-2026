import "server-only";
import { zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";
import { AiUnavailableError, getAiClient, reasoningParams } from "@/lib/ai/client";
import type { ClassGroup } from "@/lib/clase/grupos";
import type { Misconception, MisconceptionId } from "@/lib/types";
import { NOMBRE_APP } from "@/lib/marca";

const MAX_FIELD = 3_000;

/** The warm-up exercise the Analista drafts. Never «write from scratch»: fix, predict or parsons. */
export const warmUpSchema = z.object({
  category: z.string(), // the targeted misconception id
  title: z.string().trim().min(1).max(200),
  type: z.enum(["fix", "predict", "parsons"]),
  statement: z.string().trim().min(1).max(MAX_FIELD),
  code: z.string().trim().min(1).max(MAX_FIELD),
  expectedOutput: z // what the correct program prints
    .string()
    .max(MAX_FIELD)
    .refine((s) => s.trim().length > 0),
  reason: z.string().trim().min(1).max(MAX_FIELD), // why this exercise, citing the class data
});

export type WarmUp = Omit<z.infer<typeof warmUpSchema>, "category"> & { category: MisconceptionId };

export type WarmUpInput = {
  target: ClassGroup; // the group with most students
  groups: ClassGroup[]; // every group, largest first
  misconception: Misconception;
};

// What the model must return. `enoughData: false` means «I can't propose something grounded».
const modelSchema = z.object({
  enoughData: z.boolean(),
  title: z.string(),
  type: z.enum(["fix", "predict", "parsons"]),
  statement: z.string(),
  code: z.string(),
  expectedOutput: z.string(),
  reason: z.string(),
});

export class NotEnoughDataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NotEnoughDataError";
  }
}

export class WarmUpError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WarmUpError";
  }
}

const INSTRUCTIONS = `Eres el Analista de clase de ${NOMBRE_APP}, una herramienta para clases de programación en Python (bucles y range).
Hablas con el profesor. A partir de los errores de hoy, propones UN ejercicio de calentamiento para empezar la próxima clase. El profesor lo revisará, lo editará y decidirá si lo usa: tú solo propones.

El ejercicio:
- Se centra en la idea equivocada indicada como objetivo (la que más alumnos tienen).
- Es de uno de estos tipos, porque el alumno nunca escribe código desde cero:
  - fix: code tiene un bug pequeño que hay que arreglar.
  - predict: el alumno lee code y predice qué imprime.
  - parsons: code es el programa correcto; el alumno ordenará sus líneas.
- Es corto (de 2 a 6 líneas de Python), nuevo y distinto de las respuestas de los alumnos.
- expectedOutput es lo que imprime el programa correcto, exacto.
- statement: el enunciado para el alumno, en castellano, una o dos frases, sin dar la respuesta.
- reason: por qué este ejercicio, citando los datos de la clase (cuántos alumnos, qué error). Sin decir al profesor qué tiene que hacer.

Si los datos no bastan para proponer algo con fundamento, pon enoughData a false, explica en reason qué falta y deja el resto vacío. No inventes errores que no aparecen en los datos.`;

/** Asks the model for a warm-up exercise. Throws NotEnoughDataError if the model says the data is not enough. */
export async function proposeWarmUp(input: WarmUpInput): Promise<WarmUp> {
  const ai = getAiClient();
  if (!ai) throw new AiUnavailableError();

  const response = await ai.client.responses.create({
    model: ai.model,
    ...reasoningParams(ai),
    instructions: INSTRUCTIONS,
    input: buildPrompt(input),
    text: { format: zodTextFormat(modelSchema, "warm_up") },
  });

  return normalizeWarmUp(JSON.parse(response.output_text), input.target.category);
}

/** Validates the model's answer and pins the targeted category (the model does not choose it). */
export function normalizeWarmUp(raw: unknown, category: MisconceptionId): WarmUp {
  const parsed = modelSchema.safeParse(raw);
  if (!parsed.success) throw new WarmUpError("La respuesta del Analista no tiene el formato esperado.");
  const { enoughData, ...fields } = parsed.data;
  if (!enoughData) {
    throw new NotEnoughDataError(fields.reason.trim() || "El Analista dice que todavía no hay datos suficientes.");
  }
  const result = warmUpSchema.safeParse({ ...fields, category, expectedOutput: fields.expectedOutput.trimEnd() + "\n" });
  if (!result.success) throw new WarmUpError("El Analista ha dejado campos del ejercicio vacíos.");
  return { ...result.data, category };
}

function buildPrompt({ target, groups, misconception }: WarmUpInput): string {
  return [
    `## Objetivo: ${misconception.id} — ${misconception.name}`,
    `${misconception.description} Ejemplo típico: ${misconception.example}`,
    `Alumnos con este error ahora mismo: ${target.students.length}`,
    `## Evidencias de esos alumnos\n${target.examples.map((e) => `- ${e.evidence}`).join("\n") || "(ninguna)"}`,
    `## Todos los grupos de hoy (de más a menos alumnos)\n${groups
      .map((g) => `- ${g.category} (${g.name}): ${g.students.length} alumnos`)
      .join("\n")}`,
  ].join("\n\n");
}
