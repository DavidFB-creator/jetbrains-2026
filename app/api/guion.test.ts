// Integration test of the CURRENT demo script (docs/demo.md), across roles: calls the real
// route handlers in order, with SQLite in memory and the AI simulated. The older walk-through
// (session → attempt → Tutor → map) is in flujo.test.ts; this one covers what the script
// shows live since then: «Atascados sin pedir ayuda», «Lo he explicado», the student file,
// the class summary, «Cómo entran los alumnos» and the map 15 minutes later.
// Only the session cookie, the OpenAI client, next/server's `connection` and the clock
// (only `Date`, so nothing else waits) are replaced.
import type OpenAI from "openai";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { getAiClient } from "@/lib/ai/client";
import { pushTestSchema } from "@/lib/db/testing";
import { getExercises } from "@/lib/exercises";
import { getStudentId } from "@/lib/session";
import type { Exercise } from "@/lib/types";
import { GET as getAcceso } from "./clase/acceso/route";
import { GET as getFicha } from "./clase/alumno/[id]/route";
import { GET as getAtascados } from "./clase/atascados/route";
import { DELETE as deleteExplicado, GET as getExplicado, POST as postExplicado } from "./clase/explicado/route";
import { GET as getGrupos } from "./clase/grupos/route";
import { GET as getMapa } from "./clase/mapa/route";
import { GET as getResumen } from "./clase/resumen/route";
import { POST as postIntento } from "./intento/route";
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

const RANGE = "contar-hasta-5"; // the big group: range_includes_end
const SUMA = "suma-del-1-al-10"; // a small group: accumulator_reset
const MINUTE = 60_000;

// Simulated OpenAI. The Diagnosticador answers by exercise; the Tutor always asks back.
const create = vi.fn(async (body: { input?: unknown; text?: { format?: { name?: string } } }) => {
  if (body.text?.format?.name === "diagnosis") {
    const suma = String(body.input).includes("Las oes del cocodrilo");
    return {
      output_text: JSON.stringify(
        suma
          ? { category: "accumulator_reset", confidence: 0.85, evidence: "El alumno pone total = 0 dentro del bucle." }
          : { category: "range_includes_end", confidence: 0.9, evidence: "El alumno usa range(1, 5) y espera 5 peldaños." },
      ),
    };
  }
  return { output_text: JSON.stringify({ reply: "¿Cuál es el último número que imprime ahora?" }) };
});

type Name = "Ana" | "Bruno" | "Carla" | "David" | "Elena" | "Fran";
const ids = {} as Record<Name, string>;
let exercises: Exercise[] = [];

// The students of the script work in Spanish (#357): the code they see, the outputs the server
// checks and the exercise the Diagnosticador reads are in the language of the `idioma` cookie,
// and the answers and the simulated AI above are written for the Spanish exercises.
const json = (url: string, method: string, body: unknown) =>
  new Request(url, { method, headers: { "content-type": "application/json", cookie: "idioma=es" }, body: JSON.stringify(body) });
const as = (name: Name) => vi.mocked(getStudentId).mockResolvedValue(ids[name]);
/** The clock moves only when the test says so: one second per action unless told otherwise. */
const tick = (ms = 1_000) => vi.setSystemTime(Date.now() + ms);

/** One attempt of `name`. Passing a predict exercise needs its exact output: the server checks it. */
async function attempt(name: Name, exerciseId: string, passed: boolean) {
  as(name);
  tick();
  const exercise = exercises.find((e) => e.id === exerciseId)!;
  const answer = exercise.type === "predict" ? (passed ? exercise.expectedOutput : "no lo sé") : `# intento de ${name}`;
  const res = await postIntento(
    json("http://localhost/api/intento", "POST", { exerciseId, answer, output: passed ? "ok" : "", passed, timedOut: false }),
  );
  expect(res.status, `POST /api/intento de ${name} en ${exerciseId}`).toBe(200);
}
async function askTutor(name: Name, exerciseId: string) {
  as(name);
  tick();
  const res = await postTutor(json("http://localhost/api/tutor", "POST", { exerciseId, message: "No sé por qué falla" }));
  expect(res.status, `POST /api/tutor de ${name}`).toBe(200);
}

const get = async <T>(res: Response | Promise<Response>): Promise<T> => {
  const r = await res;
  expect(r.status, `${r.url || "la ruta"} tiene que responder 200`).toBe(200);
  return (await r.json()) as T;
};
type Person = { id: string; name: string };
type Mapa = { students: Person[]; cells: { studentId: string; exerciseId: string; state: string }[]; needsSupport: Person[]; ahead: Person[] };
type Grupos = { groups: { category: string; students: Person[] }[] };
type Atascados = { students: { student: Person; exercises: { exerciseId: string; stuckSince: string }[] }[] };
type Marca = { category: string; explainedAt: string; total: number; solved: number };
type Ficha = { exercises: { id: string; solvedAfterExplanation: { name: string; explainedAt: string } | null }[] };
type Resumen = {
  students: number;
  exercises: number;
  solved: number;
  needsSupport: Person[];
  ahead: Person[];
  errors: { category: string; still: number; mark: Omit<Marca, "category"> | null }[];
};

const mapa = () => get<Mapa>(getMapa());
const grupos = () => get<Grupos>(getGrupos());
const atascados = () => get<Atascados>(getAtascados());
const marcas = async () => (await get<{ marks: Marca[] }>(getExplicado())).marks;
const ficha = (name: Name) =>
  get<Ficha>(getFicha(new Request(`http://localhost/api/clase/alumno/${ids[name]}`), { params: Promise.resolve({ id: ids[name] }) }));
const namesOf = (people: Person[]) => people.map((p) => p.name).sort();
const groupNames = (g: Grupos, category: string) => namesOf(g.groups.find((x) => x.category === category)?.students ?? []);
const stuckCells = (m: Mapa) => m.cells.filter((c) => c.state === "stuck");

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-11-28T10:00:00Z") });
  await pushTestSchema();
  vi.mocked(getAiClient).mockReturnValue({
    client: { responses: { create } } as unknown as OpenAI,
    model: "modelo-simulado",
    reasoningEffort: "low",
  });
  exercises = await getExercises();
  for (const id of [RANGE, SUMA]) {
    if (!exercises.some((e) => e.id === id && e.type === "fix")) throw new Error(`Falta el ejercicio fix «${id}» en lib/exercises/data`);
  }
});

afterAll(() => {
  vi.useRealTimers();
});

describe("guion actual de la demo (docs/demo.md)", () => {
  it("1. La clase: unos fallan, Bruno pregunta al Tutor, Carla se atasca sin preguntar y David se atasca y pregunta", async () => {
    for (const name of ["Ana", "Bruno", "Carla", "David", "Elena", "Fran"] as const) {
      const res = await postSesion(json("http://localhost/api/sesion", "POST", { name }));
      ids[name] = ((await res.json()) as { studentId: string }).studentId;
    }
    await attempt("Ana", RANGE, false);
    await attempt("Bruno", RANGE, false);
    await askTutor("Bruno", RANGE);
    for (let i = 0; i < 3; i++) await attempt("Carla", RANGE, false);
    for (let i = 0; i < 3; i++) await attempt("David", RANGE, false);
    await askTutor("David", RANGE);
    await attempt("Elena", SUMA, false);
    for (const e of exercises) await attempt("Fran", e.id, true); // everything at the first try

    const m = await mapa();
    expect(namesOf(m.students), "el mapa tiene a los 6 alumnos").toEqual(["Ana", "Bruno", "Carla", "David", "Elena", "Fran"]);
    expect(namesOf(m.ahead), "«Van sobrados»: quien lo resuelve todo a la primera").toEqual(["Fran"]);
  });

  it("2. Grupos y «Atascados sin pedir ayuda»: sale Carla, y David no, porque preguntó al Tutor (#111, #130)", async () => {
    const g = await grupos();
    expect(groupNames(g, "range_includes_end"), "el grupo grande").toEqual(["Ana", "Bruno", "Carla", "David"]);
    expect(groupNames(g, "accumulator_reset"), "el grupo pequeño").toEqual(["Elena"]);

    const { students } = await atascados();
    expect(
      students.map((s) => s.student.name),
      "«Atascados sin pedir ayuda»: 3 fallos en el mismo ejercicio y ningún mensaje al Tutor en él",
    ).toEqual(["Carla"]);
    expect(students[0].exercises.map((e) => e.exerciseId)).toEqual([RANGE]);
  });

  it("3. «Lo he explicado» en el grupo grande → lo resuelven 2 → «2 de 4», la ficha lo dice y «Deshacer» lo quita (#95)", async () => {
    tick();
    const marked = await postExplicado(json("http://localhost/api/clase/explicado", "POST", { category: "range_includes_end" }));
    expect(marked.status, "POST /api/clase/explicado").toBe(200);
    expect(await marcas(), "recién explicado: 0 de 4").toEqual([
      expect.objectContaining({ category: "range_includes_end", total: 4, solved: 0 }),
    ]);

    await attempt("Ana", RANGE, true);
    await attempt("Bruno", RANGE, true);
    expect(await marcas(), "desde entonces, 2 de 4 lo han resuelto").toEqual([
      expect.objectContaining({ category: "range_includes_end", total: 4, solved: 2 }),
    ]);

    const anaFile = (await ficha("Ana")).exercises.find((e) => e.id === RANGE);
    expect(anaFile?.solvedAfterExplanation, "la ficha de Ana dice que lo resolvió después de la explicación").toMatchObject({
      explainedAt: expect.any(String),
    });
    const carlaFile = (await ficha("Carla")).exercises.find((e) => e.id === RANGE);
    expect(carlaFile?.solvedAfterExplanation, "Carla no lo ha resuelto: su ficha no dice nada").toBeNull();

    const undone = await deleteExplicado(json("http://localhost/api/clase/explicado", "DELETE", { category: "range_includes_end" }));
    expect(undone.status, "DELETE /api/clase/explicado («Deshacer»)").toBe(200);
    expect(await marcas(), "después de «Deshacer» no queda ninguna marca").toEqual([]);
    expect((await ficha("Ana")).exercises.find((e) => e.id === RANGE)?.solvedAfterExplanation, "ni en la ficha").toBeNull();

    // Explained again, for the summary: now the group is Carla and David.
    tick();
    await postExplicado(json("http://localhost/api/clase/explicado", "POST", { category: "range_includes_end" }));
    expect(await marcas()).toEqual([expect.objectContaining({ total: 2, solved: 0 })]);
  });

  it("4. /api/clase/resumen cuadra con el mapa, los grupos y la marca de «Lo he explicado» (#106)", async () => {
    const [r, m, g, marks] = await Promise.all([get<Resumen>(getResumen()), mapa(), grupos(), marcas()]);
    expect(r.students, "alumnos").toBe(m.students.length);
    expect(r.exercises, "ejercicios").toBe(exercises.length);
    expect(r.solved, "celdas resueltas, las mismas que en el mapa").toBe(m.cells.filter((c) => c.state === "solved").length);
    expect(namesOf(r.needsSupport), "«Necesitan apoyo», el mismo que en el mapa").toEqual(namesOf(m.needsSupport));
    expect(namesOf(r.ahead), "«Van sobrados», el mismo que en el mapa").toEqual(namesOf(m.ahead));

    for (const group of g.groups) {
      const error = r.errors.find((e) => e.category === group.category);
      expect(error?.still, `«${group.category}»: quien aún lo tiene es el tamaño de su grupo`).toBe(group.students.length);
    }
    const range = r.errors.find((e) => e.category === "range_includes_end");
    const { explainedAt, total, solved } = marks[0];
    expect(range?.mark, "el error explicado lleva la misma marca que /api/clase/explicado").toEqual({ explainedAt, total, solved });
    expect(r.errors.find((e) => e.category === "accumulator_reset")?.mark, "el que no se ha explicado, sin marca").toBeNull();
  });

  it("5. «Cómo entran los alumnos»: /api/clase/acceso responde con la forma del contrato (#121)", async () => {
    const { urls } = await get<{ urls: { url: string; name: string; likely: boolean }[] }>(
      getAcceso(new Request("http://localhost:3000/api/clase/acceso")),
    );
    expect(Array.isArray(urls), "{ urls: [...] }").toBe(true);
    for (const u of urls) {
      expect(u, "cada dirección: { url, name, likely }").toEqual({ url: expect.any(String), name: expect.any(String), likely: expect.any(Boolean) });
      expect(u.url, "con el protocolo y el puerto con los que se abrió el panel").toMatch(/^http:\/\/.+:3000\/?$/);
    }
  });

  it("6. 15 minutos después: el aviso sigue igual y el mapa marca más atascados (#130)", async () => {
    const [noticeBefore, mapBefore] = await Promise.all([atascados(), mapa()]);
    tick(15 * MINUTE);
    const [noticeAfter, mapAfter] = await Promise.all([atascados(), mapa()]);

    expect(noticeAfter, "el aviso no depende del reloj: los mismos alumnos y desde el mismo momento").toEqual(noticeBefore);
    expect(stuckCells(mapAfter).length, "el mapa sí: quien lleva más de 5 minutos sin resolverlo pasa a atascado").toBeGreaterThan(
      stuckCells(mapBefore).length,
    );
    expect(
      mapAfter.cells.find((c) => c.studentId === ids.Elena && c.exerciseId === SUMA)?.state,
      "Elena falló una vez hace más de 5 minutos: en el mapa ya está atascada",
    ).toBe("stuck");
  });
});
