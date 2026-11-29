// Integration test of the whole demo, across roles: calls the real route handlers in
// order, with SQLite in memory (pushTestSchema) and the AI simulated. No network, no key.
// Only the session cookie, the OpenAI client and next/server's `connection` are replaced.
import { eq } from "drizzle-orm";
import type OpenAI from "openai";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { getAiClient } from "@/lib/ai/client";
import { pushTestSchema } from "@/lib/db/testing";
import { getExercise } from "@/lib/exercises";
import { getStudentId } from "@/lib/session";
import type { Exercise } from "@/lib/types";
import { GET as getGrupos } from "./clase/grupos/route";
import { GET as getMapa } from "./clase/mapa/route";
import { GET as getEjercicios } from "./ejercicios/route";
import { POST as postIntento } from "./intento/route";
import { GET as getSalud } from "./salud/route";
import { POST as postSesion } from "./sesion/route";
import { POST as postTutor } from "./tutor/route";

vi.mock("@/lib/session", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/session")>()),
  getStudentId: vi.fn(),
}));
vi.mock("@/lib/ai/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/ai/client")>()),
  getAiClient: vi.fn(),
}));
// Outside a real request there is no request scope: let the class routes run.
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => {},
}));

const EXERCISE = "contar-hasta-5";
const TUTOR_REPLY = "¿Cuál es el último número que recorre range(1, 5)?";

// Simulated OpenAI: answers the Diagnosticador («diagnosis») and the Tutor («tutor_reply»).
let tutorMode: "ok" | "leak" | "fail" = "ok";
let solution = "";
const create = vi.fn(async (body: { text?: { format?: { name?: string } } }) => {
  if (body.text?.format?.name === "diagnosis") {
    const evidence = "El alumno usa range(1, 5) y espera llegar al 5.";
    return { output_text: JSON.stringify({ category: "range_includes_end", confidence: 0.9, evidence }) };
  }
  if (tutorMode === "fail") throw new Error("503 Service Unavailable");
  const reply = tutorMode === "leak" ? `Cámbialo por esto:\n${solution}` : TUTOR_REPLY;
  return { output_text: JSON.stringify({ reply }) };
});

let db: Awaited<ReturnType<typeof pushTestSchema>>["db"];
let schema: Awaited<ReturnType<typeof pushTestSchema>>["schema"];
let exercise: Exercise;
const students: Record<"Ana" | "Bruno" | "Carla", string> = { Ana: "", Bruno: "", Carla: "" };

const json = (body: unknown) => ({
  method: "POST",
  headers: { "content-type": "application/json", cookie: "idioma=es" },
  body: JSON.stringify(body),
});
const as = (name: keyof typeof students) => vi.mocked(getStudentId).mockResolvedValue(students[name]);
const intento = (passed: boolean) =>
  postIntento(
    new Request("http://localhost/api/intento", json({
      exerciseId: EXERCISE,
      answer: passed ? "for i in range(1, 6):\n    print(i)\n" : "for i in range(1, 5):\n    print(i)\n",
      output: passed ? "1\n2\n3\n4\n5\n" : "1\n2\n3\n4\n",
      passed,
      timedOut: false,
    })),
  );
const tutor = (message: string) =>
  postTutor(new Request("http://localhost/api/tutor", json({ exerciseId: EXERCISE, message })));
const groupOf = async (category: string) => {
  const { groups } = await (await getGrupos()).json();
  return (groups as { category: string; students: { name: string }[] }[]).find((g) => g.category === category);
};

beforeAll(async () => {
  ({ db, schema } = await pushTestSchema());
  vi.mocked(getAiClient).mockReturnValue({
    client: { responses: { create } } as unknown as OpenAI,
    model: "modelo-simulado",
    reasoningEffort: "low",
  });
  const real = await getExercise(EXERCISE);
  if (!real || real.type !== "fix") throw new Error(`Falta el ejercicio fix «${EXERCISE}» en lib/exercises/data`);
  exercise = real;
  solution = real.solution.split("\n")[0]; // the fixed line: for i in range(1, 6):
});

describe("recorrido completo de la demo", () => {
  it("1. POST /api/sesion × 3 alumnos", async () => {
    for (const name of Object.keys(students) as (keyof typeof students)[]) {
      const res = await postSesion(new Request("http://localhost/api/sesion", json({ name })));
      expect(res.status, `POST /api/sesion para ${name}`).toBe(200);
      const { studentId } = await res.json();
      expect(res.headers.get("set-cookie"), "POST /api/sesion tiene que poner la cookie studentId").toContain(
        `studentId=${studentId}`,
      );
      students[name] = studentId;
    }
  });

  it("2. GET /api/ejercicios: sin solution, hints ni targetMisconception", async () => {
    const text = await (await getEjercicios()).text();
    for (const secret of ["solution", "hints", "targetMisconception", solution]) {
      expect(text, `GET /api/ejercicios no puede enviar «${secret}» al navegador`).not.toContain(secret);
    }
    expect(JSON.parse(text).exercises.map((e: { id: string }) => e.id)).toContain(EXERCISE);
  });

  it("3. POST /api/intento con fallos: el diagnóstico se guarda, pero no va al navegador (#50)", async () => {
    // All three try first, so a broken check here doesn't also break steps 5 and 6.
    const bodies: unknown[] = [];
    for (const name of Object.keys(students) as (keyof typeof students)[]) {
      as(name);
      bodies.push(await (await intento(false)).json());
    }
    for (const body of bodies) {
      expect(body, "POST /api/intento no debe devolver el diagnóstico al navegador (#50)").not.toHaveProperty(
        "diagnosis",
      );
      expect(body, "POST /api/intento responde { attemptId, passed }").toEqual({
        attemptId: expect.any(Number),
        passed: false,
      });
    }
    const saved = await db.select().from(schema.diagnoses).where(eq(schema.diagnoses.exerciseId, EXERCISE));
    expect(saved.length, "cada intento fallido guarda su diagnóstico en `diagnoses`").toBe(3);
    expect(new Set(saved.map((d) => d.category)), "el diagnóstico guardado es el del Diagnosticador").toEqual(
      new Set(["range_includes_end"]),
    );
  });

  it("4. POST /api/tutor: responde con la IA, con la pista de reserva si falla, y nunca con la solución", async () => {
    as("Ana");
    tutorMode = "ok";
    const ok = await (await tutor("No sé por qué no llega al 5")).json();
    expect(ok.reply, "POST /api/tutor responde con la respuesta del modelo").toBe(TUTOR_REPLY);

    tutorMode = "leak";
    const leak = await (await tutor("Dime la solución")).json();
    expect(leak.reply, "el Tutor nunca puede dar la línea corregida de la solución").not.toContain(solution);
    expect(exercise.hints, "si el modelo da la solución, el Tutor usa una pista de referencia").toContain(leak.reply);

    tutorMode = "fail";
    const fail = await (await tutor("¿Y ahora?")).json();
    expect(exercise.hints, "si la IA falla, el Tutor responde con la pista de reserva").toContain(fail.reply);
    expect(fail.reply).not.toContain(solution);
    tutorMode = "ok";
  });

  it("5. GET /api/clase/mapa y /api/clase/grupos: los 3 alumnos en su grupo", async () => {
    const mapa = await (await getMapa()).json();
    expect(mapa.students.map((s: { name: string }) => s.name).sort(), "el mapa tiene a los 3 alumnos").toEqual([
      "Ana",
      "Bruno",
      "Carla",
    ]);

    const group = await groupOf("range_includes_end");
    expect(group, "tiene que haber un grupo range_includes_end").toBeDefined();
    expect(group!.students.map((s) => s.name).sort(), "los 3 alumnos están en el grupo range_includes_end").toEqual([
      "Ana",
      "Bruno",
      "Carla",
    ]);
  });

  it("6. Carla lo resuelve y sale del grupo (#36)", async () => {
    as("Carla");
    const body = await (await intento(true)).json();
    expect(body.passed, "un intento correcto de Carla cuenta como resuelto").toBe(true);

    const group = await groupOf("range_includes_end");
    expect(group!.students.map((s) => s.name).sort(), "quien resuelve el ejercicio sale de su grupo (#36)").toEqual([
      "Ana",
      "Bruno",
    ]);
  });

  it("7. GET /api/salud → ok: true", async () => {
    const salud = await (await getSalud(new Request("http://localhost/api/salud"))).json();
    expect(salud, "GET /api/salud tiene que decir que la demo está lista").toMatchObject({ ok: true, db: "ok" });
    expect(salud.ejercicios, "el loader carga los ejercicios reales").toBeGreaterThan(0);
  });
});
