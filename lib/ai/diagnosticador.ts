import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";
import { aiErrorHint, AiUnavailableError, getAiClient, reasoningParams, type AiClient } from "@/lib/ai/client";
import { IDIOMA_POR_DEFECTO, NOMBRE_IDIOMA, type Idioma } from "@/lib/ai/idioma";
import { literal, REGLA_LITERAL, REGLA_SALIDAS, salida } from "@/lib/ai/literal";
import { db, schema } from "@/lib/db";
import { buscarEjercicio } from "@/lib/clase/retos-servidor";
import { getMisconceptions } from "@/lib/exercises";
import { MISCONCEPTION_IDS, type Diagnosis, type Exercise, type Misconception, type MisconceptionId } from "@/lib/types";
import { NOMBRE_APP } from "@/lib/marca";

const MAX_TEXT = 4_000; // per block sent to the model
const MAX_MESSAGES = 20; // latest tutor messages of this exercise
const MAX_PREVIOUS = 10; // latest diagnoses of this student (any exercise)
const MAX_EVIDENCE = 300;
// «Comprobar» waits for the diagnosis: one try of at most 8 s (measured ~2 s with
// gpt-5.6-luna). If it times out the attempt is saved anyway with `diagnosis: null`.
const DIAGNOSE_REQUEST = { timeout: 8_000, maxRetries: 0 };

export type PreviousDiagnosis = Diagnosis & { exerciseId: string };

export type DiagnoseInput = {
  exercise: Exercise; // complete, with the solution
  answer: string; // code (fix, parsons) or prediction (predict)
  output: string;
  timedOut: boolean;
  conversation: { role: "student" | "tutor"; text: string }[];
  misconceptions: Misconception[];
  previous: PreviousDiagnosis[]; // oldest first: the student's memory
  /** Language of `evidence`, which the teacher reads (#277). Castellano if missing. */
  idioma?: Idioma;
};

// What the model must return (strict JSON schema). The answer is then parsed
// with the lenient schema below, so anything off the list still becomes `other`.
const modelSchema = z.object({
  category: z.enum([...MISCONCEPTION_IDS, "other"]),
  confidence: z.number(),
  evidence: z.string(),
});

const rawSchema = z.object({
  category: z.string(),
  confidence: z.number(),
  evidence: z.string(),
});

/** Rule 2 of the prompt the app uses. */
const CONFIDENCE_RULE = `2. confidence: de 0 a 1. Con poca evidencia, sé prudente. Si los diagnósticos anteriores del alumno apuntan al mismo error, puedes subirla. Si la nueva evidencia los contradice, cambia de categoría y bájala.`;

/**
 * Rule 2 of the «calibrado» variant (#131), only for the evaluation: explicit criteria for
 * the confidence. Its examples are not cases of the evaluation (lib/seed/attempts*.json).
 */
const CALIBRATED_CONFIDENCE_RULE = `2. confidence: de 0 a 1, y calibrada: si dices 0.9, de cada 10 casos como este tendrías que acertar 9.
   - 0.85 o más solo si la respuesta muestra un único error típico y nada apunta a otro: por ejemplo, el alumno lo explica en su mensaje, o la salida solo se explica por ese error.
   - Entre 0.5 y 0.65 si el caso es ambiguo, es decir, si se cumple alguna de estas: la misma respuesta encaja con dos errores típicos; no hay ningún mensaje del alumno que aclare qué pensaba; la salida no distingue entre las explicaciones posibles. Elige igualmente la categoría más probable.
   - Menos de 0.5 si casi no hay evidencia (respuesta vacía, una errata, un cambio que no tiene que ver con bucles ni range); entonces suele ser "other".
   - Si los diagnósticos anteriores del alumno apuntan al mismo error, puedes subirla un poco. Si la nueva evidencia los contradice, cambia de categoría y bájala.
   Ejemplos:
   - Ejercicio «imprime los múltiplos de 3 del 3 al 30», respuesta for i in range(3, 30, 3): print(i), sin mensaje. Encaja con range_includes_end y con off_by_one, y la salida no los distingue: la categoría que veas más probable, con confidence 0.55.
   - Ejercicio «escribe 7 líneas», respuesta for i in range(1, 7), y el alumno dice «creía que range(1, 7) llegaba hasta el 7»: range_includes_end con confidence 0.9.`;

/** How the sentence for the teacher starts, in each language (#277). */
const SUJETO: Record<Idioma, string> = { es: "«El alumno…»", ca: "«L'alumne…»", en: "«The student…»" };

/** If the evidence quoted the solution, this replaces it (#277: in the teacher's language). */
const EVIDENCIA_GENERICA: Record<Idioma, string> = {
  es: "La respuesta del alumno encaja con este error típico.",
  ca: "La resposta de l'alumne encaixa amb aquest error típic.",
  en: "The student's answer fits this typical mistake.",
};

const instructions = (confidenceRule: string, idioma: Idioma = IDIOMA_POR_DEFECTO) => `Eres el Diagnosticador de ${NOMBRE_APP}, una herramienta para clases de programación en Python (bucles y range).
No hablas con el alumno: tu diagnóstico lo usan el sistema y el profesor.

Tu tarea: identificar la idea equivocada de fondo que explica el error del alumno, no solo el síntoma. Usa el ejercicio, la respuesta del alumno, la salida de su código, su conversación con el Tutor y sus diagnósticos anteriores.

${REGLA_LITERAL} ${REGLA_SALIDAS}

Reglas:
1. category: uno de los ids de la lista de errores típicos. Si ninguno encaja con claridad, usa "other".
${confidenceRule}
3. evidence: una sola frase en ${NOMBRE_IDIOMA[idioma]}, en tercera persona (${SUJETO[idioma]}), que cite su código o algo que haya dicho y describa lo que hace o cree. No digas cuál es el resultado o el comportamiento correcto (nada de «en vez de…» ni valores esperados), ni la solución, ni cómo arreglarlo: esta frase puede llegar al alumno.
4. El error típico que trabaja el ejercicio es una pista, no una respuesta: decide por lo que ha hecho el alumno.`;

/** The Diagnosticador's prompts. The app uses `actual`; `calibrado` is the experiment of #131. */
export const DIAGNOSE_PROMPTS = {
  actual: instructions(CONFIDENCE_RULE),
  calibrado: instructions(CALIBRATED_CONFIDENCE_RULE),
} as const;
export type DiagnosePrompt = keyof typeof DIAGNOSE_PROMPTS;

export const isDiagnosePrompt = (value: string): value is DiagnosePrompt => Object.hasOwn(DIAGNOSE_PROMPTS, value);

/**
 * The instructions in the language of the sentence for the teacher (#277). In castellano they are
 * exactly DIAGNOSE_PROMPTS; in the others only rule 3 changes (the language of `evidence`).
 */
export function diagnoseInstructions(prompt: DiagnosePrompt, idioma: Idioma = IDIOMA_POR_DEFECTO): string {
  if (idioma === IDIOMA_POR_DEFECTO) return DIAGNOSE_PROMPTS[prompt];
  return instructions(prompt === "calibrado" ? CALIBRATED_CONFIDENCE_RULE : CONFIDENCE_RULE, idioma);
}

/**
 * `actual`, unless DIAGNOSTICADOR_PROMPT=calibrado. Only to measure the variant with a server
 * (`demo:preparar`, #131); it is not in .env.example and nobody needs to set it.
 */
export function promptFromEnv(): DiagnosePrompt {
  const value = process.env.DIAGNOSTICADOR_PROMPT?.trim() ?? "";
  return isDiagnosePrompt(value) ? value : "actual";
}

/**
 * Diagnoses one attempt with the model. Throws if the AI is not configured or the call fails.
 * `ai` and `prompt` are only for the evaluation (scripts/eval-diagnosticador.ts), to try other
 * efforts and prompts.
 */
export async function diagnose(
  input: DiagnoseInput,
  ai: AiClient | null = getAiClient(),
  prompt: DiagnosePrompt = promptFromEnv(),
): Promise<Diagnosis> {
  if (!ai) throw new AiUnavailableError();

  const response = await ai.client.responses.create({
    model: ai.model,
    ...reasoningParams(ai),
    instructions: diagnoseInstructions(prompt, input.idioma),
    input: buildPrompt(input),
    text: { format: zodTextFormat(modelSchema, "diagnosis") },
  }, DIAGNOSE_REQUEST);

  return protectSolution(normalizeDiagnosis(JSON.parse(response.output_text)), input);
}

/**
 * Loads the student's data, diagnoses it and saves a new row in `diagnoses`
 * (the latest one is their current memory). Never throws: if the AI is not
 * configured or fails, it returns `null` and the caller goes on without a diagnosis.
 * `idioma`: the language of the sentence for the teacher (#277); #272 passes the teacher's.
 */
export async function diagnoseStudent(
  studentId: string,
  exerciseId: string,
  attemptId?: number,
  idioma: Idioma = IDIOMA_POR_DEFECTO,
): Promise<Diagnosis | null> {
  try {
    const input = await loadInput(studentId, exerciseId, attemptId, idioma);
    if (!input) return null;
    const diagnosis = await diagnose({ ...input, idioma });
    await db.insert(schema.diagnoses).values({ studentId, exerciseId, attemptId: attemptId ?? null, ...diagnosis });
    return diagnosis;
  } catch (error) {
    if (error instanceof AiUnavailableError) {
      warnOnce(error.message);
    } else {
      console.error("Diagnosticador:", error);
      const hint = aiErrorHint(error);
      if (hint) console.warn(`Diagnosticador: ${hint}`);
    }
    return null;
  }
}

async function loadInput(studentId: string, exerciseId: string, attemptId: number | undefined, idioma: Idioma): Promise<DiagnoseInput | null> {
  // Also a reto of the bank (#262); the code the student saw, in their language (#357).
  const exercise = await buscarEjercicio(exerciseId, idioma);
  if (!exercise) return null;

  const { attempts, tutorMessages, diagnoses } = schema;
  const [attempt] = await db
    .select()
    .from(attempts)
    .where(
      attemptId === undefined
        ? and(eq(attempts.studentId, studentId), eq(attempts.exerciseId, exerciseId))
        : and(eq(attempts.id, attemptId), eq(attempts.studentId, studentId)),
    )
    .orderBy(desc(attempts.id))
    .limit(1);

  const messages = await db
    .select({ role: tutorMessages.role, text: tutorMessages.text })
    .from(tutorMessages)
    .where(and(eq(tutorMessages.studentId, studentId), eq(tutorMessages.exerciseId, exerciseId)))
    .orderBy(desc(tutorMessages.id))
    .limit(MAX_MESSAGES);

  const previous = await db
    .select({
      exerciseId: diagnoses.exerciseId,
      category: diagnoses.category,
      confidence: diagnoses.confidence,
      evidence: diagnoses.evidence,
    })
    .from(diagnoses)
    .where(eq(diagnoses.studentId, studentId))
    .orderBy(desc(diagnoses.id))
    .limit(MAX_PREVIOUS);

  return {
    exercise,
    // Without an attempt yet (a tutor message before the first «Comprobar»), use the exercise code.
    answer: attempt?.answer ?? exercise.code,
    output: attempt?.output ?? "",
    timedOut: attempt?.timedOut ?? false,
    conversation: messages.reverse(),
    misconceptions: await getMisconceptions(),
    previous: previous.reverse(),
  };
}

/** Validates the model's answer: unknown category → `other`, confidence in 0..1, one short sentence. */
export function normalizeDiagnosis(raw: unknown): Diagnosis {
  const parsed = rawSchema.parse(raw);
  const id = parsed.category.trim().toLowerCase();
  const category = (MISCONCEPTION_IDS as readonly string[]).includes(id) ? (id as MisconceptionId) : "other";
  const confidence = Number.isFinite(parsed.confidence) ? Math.min(1, Math.max(0, parsed.confidence)) : 0;
  const evidence = parsed.evidence.replace(/\s+/g, " ").trim().slice(0, MAX_EVIDENCE) || "Sin evidencia suficiente.";
  return { category, confidence, evidence };
}

/**
 * The evidence is not sent to the browser, but it goes into the Tutor's prompt
 * (and the Tutor talks to the student): if it quotes a fixed line of the solution, drop it.
 */
function protectSolution(diagnosis: Diagnosis, input: DiagnoseInput): Diagnosis {
  if (input.exercise.type !== "fix") return diagnosis;
  const studentLines = new Set(input.answer.split("\n").map((l) => l.trim()));
  const fixedLines = input.exercise.solution
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length >= 4 && !studentLines.has(l));
  if (!fixedLines.some((line) => diagnosis.evidence.includes(line))) return diagnosis;
  return { ...diagnosis, evidence: EVIDENCIA_GENERICA[input.idioma ?? IDIOMA_POR_DEFECTO] };
}

/** The prompt for one attempt. Code and outputs go between tags, literal (#269): see lib/ai/literal.ts. */
export function buildPrompt(input: DiagnoseInput): string {
  const { exercise } = input;
  const reference =
    exercise.type === "fix"
      ? `## Solución de referencia (solo para ti: no la cites)\n${literal("solucion", exercise.solution)}`
      : exercise.type === "parsons"
        ? "## El código de arriba es el programa correcto: el alumno tenía que ordenar sus líneas"
        : "## El alumno tenía que predecir la salida de este código sin ejecutarlo";
  const answerTitle = exercise.type === "predict" ? "Predicción del alumno" : "Código del alumno";
  // A prediction is an output: line by line, like the expected one.
  const answer = exercise.type === "predict" ? salida("prediccion_del_alumno", input.answer, MAX_TEXT) : literal("codigo_del_alumno", input.answer, MAX_TEXT);

  return [
    `## Ejercicio (${exercise.type}): ${exercise.title}`,
    exercise.statement,
    `## Código del ejercicio\n${literal("codigo_del_ejercicio", exercise.code)}`,
    reference,
    `## Salida esperada\n${salida("salida_esperada", exercise.expectedOutput)}`,
    `## Error típico que trabaja el ejercicio\n${exercise.targetMisconception}`,
    `## ${answerTitle}\n${answer}`,
    exercise.type === "predict"
      ? null
      : `## Salida de su código${input.timedOut ? " (se cortó por tiempo: posible bucle infinito)" : ""}\n${salida("salida_del_alumno", input.output, MAX_TEXT)}`,
    `## Conversación con el Tutor\n${
      input.conversation.map((m) => `${m.role === "student" ? "Alumno" : "Tutor"}: ${m.text}`).join("\n") ||
      "(sin conversación)"
    }`,
    `## Diagnósticos anteriores del alumno (el más antiguo primero)\n${
      input.previous
        .map((d) => `- [${d.exerciseId}] ${d.category} (confianza ${d.confidence.toFixed(2)}): ${d.evidence}`)
        .join("\n") || "(ninguno)"
    }`,
    `## Lista de errores típicos\n${input.misconceptions
      .map((m) => `- ${m.id}: ${m.name}. ${m.description} Ejemplo: ${m.example}`)
      .join("\n")}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

let warned = false;
function warnOnce(message: string) {
  if (warned) return;
  warned = true;
  console.warn(`Diagnosticador desactivado. ${message}`);
}
