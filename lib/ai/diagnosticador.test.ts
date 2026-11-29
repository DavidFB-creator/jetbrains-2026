import OpenAI from "openai";
import { eq } from "drizzle-orm";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { getAiClient } from "@/lib/ai/client";
import { pushTestSchema } from "@/lib/db/testing";
import { parseExercise } from "@/lib/exercises";
import { fixRaw, predictRaw } from "@/lib/exercises/test-fixtures";
import {
  DIAGNOSE_PROMPTS,
  diagnose,
  diagnoseInstructions,
  diagnoseStudent,
  isDiagnosePrompt,
  normalizeDiagnosis,
  promptFromEnv,
  type DiagnoseInput,
} from "./diagnosticador";

vi.mock("@/lib/ai/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/ai/client")>()),
  getAiClient: vi.fn(),
}));
vi.mock("@/lib/exercises", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/exercises")>();
  const { fixRaw, predictRaw } = await import("@/lib/exercises/test-fixtures");
  const exercises = [fixRaw, predictRaw].map((raw) => original.parseExercise(raw));
  return {
    ...original,
    getExercise: vi.fn(async (id: string) => exercises.find((e) => e.id === id)),
    getMisconceptions: vi.fn(async () => [
      { id: "range_includes_end", name: "Cree que range(n) incluye n", description: "…", example: "range(5)" },
      { id: "off_by_one", name: "Se pasa o se queda corto por uno", description: "…", example: "<= en vez de <" },
    ]),
  };
});

// Simulated OpenAI client: only responses.create, returning what the test says.
const create = vi.fn();
const fakeClient = { responses: { create } } as unknown as OpenAI;
const reply = (data: unknown) => create.mockResolvedValueOnce({ output_text: JSON.stringify(data) });
const lastPrompt = () => String(create.mock.calls.at(-1)?.[0].input);

const STUDENT = "0b0e7c1e-6a3f-4c55-9d2e-5f1a2b3c4d5e";
let db: Awaited<ReturnType<typeof pushTestSchema>>["db"];
let schema: Awaited<ReturnType<typeof pushTestSchema>>["schema"];

beforeAll(async () => {
  ({ db, schema } = await pushTestSchema());
  await db.insert(schema.students).values({ id: STUDENT, name: "Ana" });
});

beforeEach(() => {
  create.mockReset();
  vi.mocked(getAiClient).mockReturnValue({ client: fakeClient, model: "modelo-de-prueba", reasoningEffort: "low" });
});

describe("normalizeDiagnosis", () => {
  it("convierte una categoría fuera de la lista en other", () => {
    expect(normalizeDiagnosis({ category: "loop_forever", confidence: 0.8, evidence: "x" }).category).toBe("other");
    expect(normalizeDiagnosis({ category: " Range_Includes_End ", confidence: 0.8, evidence: "x" }).category).toBe(
      "range_includes_end",
    );
  });

  it("deja la confianza entre 0 y 1 y la evidencia en una frase limpia", () => {
    const d = normalizeDiagnosis({ category: "off_by_one", confidence: 7, evidence: "  usa\n range(1, 5)  " });
    expect(d).toEqual({ category: "off_by_one", confidence: 1, evidence: "usa range(1, 5)" });
    expect(normalizeDiagnosis({ category: "off_by_one", confidence: -2, evidence: "" })).toMatchObject({
      confidence: 0,
      evidence: "Sin evidencia suficiente.",
    });
  });

  it("rechaza una respuesta sin los campos pedidos", () => {
    expect(() => normalizeDiagnosis({ category: "off_by_one" })).toThrow();
  });
});

describe("diagnose (cliente de OpenAI simulado)", () => {
  const input = (overrides: Partial<DiagnoseInput> = {}): DiagnoseInput => ({
    exercise: parseExercise(fixRaw),
    answer: fixRaw.code,
    output: "1\n2\n3\n4\n",
    timedOut: false,
    conversation: [],
    misconceptions: [],
    previous: [],
    ...overrides,
  });

  it("pide salida estructurada con JSON schema estricto y devuelve un Diagnosis", async () => {
    reply({ category: "range_includes_end", confidence: 0.7, evidence: "Usa range(1, 5) y espera llegar al 5." });
    const d = await diagnose(input());

    expect(d).toEqual({ category: "range_includes_end", confidence: 0.7, evidence: "Usa range(1, 5) y espera llegar al 5." });
    const body = create.mock.calls[0][0];
    expect(body.model).toBe("modelo-de-prueba");
    expect(body.reasoning).toEqual({ effort: "low" });
    expect(create.mock.calls[0][1]).toEqual({ timeout: 8_000, maxRetries: 0 }); // «Comprobar» waits at most 8 s
    expect(body.text.format).toMatchObject({ type: "json_schema", name: "diagnosis", strict: true });
  });

  it("sin esfuerzo de razonamiento configurado no envía reasoning (modelos sin razonamiento)", async () => {
    vi.mocked(getAiClient).mockReturnValue({ client: fakeClient, model: "gpt-4.1-mini" });
    reply({ category: "off_by_one", confidence: 0.5, evidence: "Usa range(1, 5)." });
    await diagnose(input());
    expect(create.mock.calls[0][0]).not.toHaveProperty("reasoning");
  });

  it("una categoría que el modelo se inventa se convierte en other", async () => {
    reply({ category: "no_sabe_python", confidence: 0.5, evidence: "Escribe range(1, 5)." });
    expect((await diagnose(input())).category).toBe("other");
  });

  it("si la evidencia cita la línea corregida de la solución, la quita (puede llegar al alumno)", async () => {
    reply({ category: "range_includes_end", confidence: 0.9, evidence: "Tendría que poner for i in range(1, 6):" });
    const d = await diagnose(input());
    expect(d.evidence).not.toContain("range(1, 6)");
    expect(d.category).toBe("range_includes_end");
  });

  it("falla si la IA no está configurada", async () => {
    vi.mocked(getAiClient).mockReturnValue(null);
    await expect(diagnose(input())).rejects.toThrow(/OPENAI_API_KEY/);
    expect(create).not.toHaveBeenCalled();
  });

  describe("elección de prompt (#131)", () => {
    const sentInstructions = () => create.mock.calls.at(-1)?.[0].instructions;
    const answer = () => reply({ category: "off_by_one", confidence: 0.6, evidence: "Usa range(1, 5)." });

    afterEach(() => {
      vi.unstubAllEnvs();
    });

    it("la app usa el prompt actual por defecto", async () => {
      answer();
      await diagnose(input());
      expect(sentInstructions()).toBe(DIAGNOSE_PROMPTS.actual);
      expect(sentInstructions()).not.toContain("calibrada");
    });

    it("la evaluación puede pedir el calibrado", async () => {
      answer();
      await diagnose(input(), getAiClient(), "calibrado");
      expect(sentInstructions()).toBe(DIAGNOSE_PROMPTS.calibrado);
    });

    it("DIAGNOSTICADOR_PROMPT=calibrado lo elige en el servidor; cualquier otro valor deja el actual", async () => {
      vi.stubEnv("DIAGNOSTICADOR_PROMPT", "calibrado");
      expect(promptFromEnv()).toBe("calibrado");
      answer();
      await diagnose(input());
      expect(sentInstructions()).toBe(DIAGNOSE_PROMPTS.calibrado);
      for (const other of ["", "Calibrado", "toString", "nuevo"]) {
        vi.stubEnv("DIAGNOSTICADOR_PROMPT", other);
        expect(promptFromEnv(), other).toBe("actual");
      }
    });

    it("las dos variantes solo cambian la regla de la confianza", () => {
      const lines = (p: string) => p.split("\n");
      const differing = lines(DIAGNOSE_PROMPTS.actual).filter((l) => !lines(DIAGNOSE_PROMPTS.calibrado).includes(l));
      expect(differing).toHaveLength(1);
      expect(differing[0]).toMatch(/^2\. confidence:/);
      expect(DIAGNOSE_PROMPTS.calibrado).toMatch(/Entre 0\.5 y 0\.65 si el caso es ambiguo/);
      expect(isDiagnosePrompt("calibrado")).toBe(true);
      expect(isDiagnosePrompt("constructor")).toBe(false);
    });
  });

  describe("idioma de la frase para el profesor (#277)", () => {
    const sentInstructions = () => String(create.mock.calls.at(-1)?.[0].instructions);
    const answer = () => reply({ category: "off_by_one", confidence: 0.6, evidence: "Usa range(1, 5)." });

    it("sin idioma, castellano: exactamente el prompt de siempre", async () => {
      answer();
      await diagnose(input());
      expect(sentInstructions()).toBe(DIAGNOSE_PROMPTS.actual);
      expect(diagnoseInstructions("actual", "es")).toBe(DIAGNOSE_PROMPTS.actual);
      expect(diagnoseInstructions("calibrado", "es")).toBe(DIAGNOSE_PROMPTS.calibrado);
    });

    it("en catalán y en inglés solo cambia la regla de evidence", async () => {
      answer();
      await diagnose(input({ idioma: "ca" }));
      expect(sentInstructions()).toContain("evidence: una sola frase en catalán estándar (normativa del IEC");
      expect(sentInstructions()).toContain("«L'alumne…»");
      const lines = (p: string) => p.split("\n");
      for (const idioma of ["ca", "en"] as const) {
        const differing = lines(diagnoseInstructions("actual", idioma)).filter((l) => !lines(DIAGNOSE_PROMPTS.actual).includes(l));
        expect(differing, idioma).toHaveLength(1);
        expect(differing[0]).toMatch(/^3\. evidence:/);
      }
      expect(diagnoseInstructions("actual", "en")).toContain("inglés británico");
      // The rules about the solution do not change with the language.
      expect(diagnoseInstructions("actual", "en")).toContain("ni la solución, ni cómo arreglarlo");
    });

    it("si la frase citaba la solución, la sustituye otra en el idioma pedido", async () => {
      reply({ category: "range_includes_end", confidence: 0.9, evidence: `Escribe ${fixRaw.solution.split("\n")[0]}` });
      expect((await diagnose(input({ idioma: "ca" }))).evidence).toBe("La resposta de l'alumne encaixa amb aquest error típic.");
    });
  });
});

describe("diagnoseStudent (memoria por alumno)", () => {
  const addAttempt = async (exerciseId: string, answer: string, output: string) => {
    const [a] = await db
      .insert(schema.attempts)
      .values({ studentId: STUDENT, exerciseId, answer, output, passed: false, timedOut: false })
      .returning();
    return a.id;
  };

  it("usa los diagnósticos anteriores y la conversación, guarda el nuevo y la memoria crece", async () => {
    // Memory from another exercise and a conversation with the Tutor on this one.
    await db.insert(schema.diagnoses).values({
      studentId: STUDENT,
      exerciseId: predictRaw.id,
      category: "range_starts_at_one",
      confidence: 0.6,
      evidence: "Predijo 1, 2 y 3 para range(3).",
    });
    await db.insert(schema.tutorMessages).values([
      { studentId: STUDENT, exerciseId: fixRaw.id, role: "student", text: "Pensaba que range(1, 5) llegaba al 5" },
      { studentId: STUDENT, exerciseId: fixRaw.id, role: "tutor", text: "¿Qué número imprime al final?", hintLevel: 1 },
    ]);
    const attemptId = await addAttempt(fixRaw.id, fixRaw.code, "1\n2\n3\n4\n");

    reply({ category: "range_includes_end", confidence: 0.8, evidence: "Dice que range(1, 5) llegaba al 5." });
    const first = await diagnoseStudent(STUDENT, fixRaw.id, attemptId);

    expect(first).toEqual({ category: "range_includes_end", confidence: 0.8, evidence: "Dice que range(1, 5) llegaba al 5." });
    const prompt = lastPrompt();
    expect(prompt).toContain("Predijo 1, 2 y 3 para range(3)."); // previous diagnosis (memory)
    expect(prompt).toContain("Alumno: Pensaba que range(1, 5) llegaba al 5"); // conversation
    expect(prompt).toContain("Tutor: ¿Qué número imprime al final?");
    expect(prompt).toContain(fixRaw.solution); // the solution is only for the model

    const saved = await db.select().from(schema.diagnoses).where(eq(schema.diagnoses.attemptId, attemptId));
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ studentId: STUDENT, exerciseId: fixRaw.id, category: "range_includes_end" });

    // Next turn (e.g. after a tutor message, without attemptId): it sees the diagnosis it just saved.
    reply({ category: "range_includes_end", confidence: 0.9, evidence: "Sigue esperando que range llegue al 5." });
    await diagnoseStudent(STUDENT, fixRaw.id);
    expect(lastPrompt()).toContain("Dice que range(1, 5) llegaba al 5.");
  });

  it("sin IA configurada devuelve null y no guarda nada", async () => {
    vi.mocked(getAiClient).mockReturnValue(null);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const before = (await db.select().from(schema.diagnoses)).length;

    expect(await diagnoseStudent(STUDENT, fixRaw.id, await addAttempt(fixRaw.id, "x", ""))).toBeNull();
    expect((await db.select().from(schema.diagnoses)).length).toBe(before);
  });

  it("si OpenAI falla o responde algo que no es JSON, devuelve null sin lanzar", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    create.mockRejectedValueOnce(new Error("503 Service Unavailable"));
    expect(await diagnoseStudent(STUDENT, fixRaw.id)).toBeNull();

    create.mockResolvedValueOnce({ output_text: "no es json" });
    expect(await diagnoseStudent(STUDENT, fixRaw.id)).toBeNull();
  });

  it("si el modelo no admite reasoning, deja en el log qué cambiar en .env.local", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const message = "Unsupported parameter: 'reasoning.effort' is not supported with this model.";
    create.mockRejectedValueOnce(
      OpenAI.APIError.generate(
        400,
        { error: { code: "unsupported_parameter", param: "reasoning.effort", message } },
        message,
        new Headers(),
      ),
    );

    expect(await diagnoseStudent(STUDENT, fixRaw.id)).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("OPENAI_REASONING_EFFORT=default"));
  });

  it("con un ejercicio que no existe no llama al modelo", async () => {
    expect(await diagnoseStudent(STUDENT, "no-existe")).toBeNull();
    expect(create).not.toHaveBeenCalled();
  });
});
