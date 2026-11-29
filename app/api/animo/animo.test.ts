// «¿Cómo te ha ido?» after each solved exercise (#218, #237), through the real routes.
import { beforeAll, describe, expect, it, vi } from "vitest";
import { GET as getClassMood } from "@/app/api/clase/animo/route";
import { pushTestSchema } from "@/lib/db/testing";
import { getStudentId } from "@/lib/session";
import { GET, POST } from "./route";

vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => {},
}));
vi.mock("@/lib/session", () => ({ getStudentId: vi.fn() }));

const ANA = "0b0e7c1e-6a3f-4c55-9d2e-5f1a2b3c4d5e";
const BRUNO = "11111111-2222-4333-8444-555555555555";
const CONTAR = "contar-hasta-5";
const CUENTA = "cuenta-atras";
const start = new Date(2026, 10, 30, 10, 0);
const at = (minutes: number) => vi.setSystemTime(new Date(start.getTime() + minutes * 60_000));
const as = (studentId: string | null) => vi.mocked(getStudentId).mockResolvedValue(studentId);
const post = (body: unknown) =>
  POST(new Request("http://localhost/api/animo", { method: "POST", headers: { "content-type": "application/json", cookie: "idioma=es" }, body: JSON.stringify(body) }));
const own = async (exerciseId?: string) =>
  (await (await GET(new Request(`http://localhost/api/animo${exerciseId ? `?exerciseId=${exerciseId}` : ""}`))).json()) as {
    mood: { mood: string; note: string | null } | null;
  };
const classMood = async () =>
  (await (await getClassMood()).json()) as { resumen: Record<string, number>; alumnos: { id: string; name: string; mood: string; note: string | null }[] };

let rows: () => Promise<{ studentId: string; exerciseId: string | null }[]>;

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const { db, schema } = await pushTestSchema();
  await db.insert(schema.students).values([
    { id: ANA, name: "Ana Alfa" },
    { id: BRUNO, name: "Bruno Zeta" },
  ]);
  const attempt = (studentId: string, exerciseId: string, passed: boolean) => ({ studentId, exerciseId, answer: "x", output: "y", passed, timedOut: false });
  // Ana solved «Contar hasta 5» and failed «Cuenta atrás»; Bruno solved «Cuenta atrás».
  await db.insert(schema.attempts).values([attempt(ANA, CONTAR, false), attempt(ANA, CONTAR, true), attempt(ANA, CUENTA, false), attempt(BRUNO, CUENTA, true)]);
  rows = () => db.select({ studentId: schema.moodCheckins.studentId, exerciseId: schema.moodCheckins.exerciseId }).from(schema.moodCheckins);
});

describe("POST /api/animo", () => {
  it("sin la cookie del alumno (o con un alumno que no existe): 401", async () => {
    as(null);
    expect((await post({ exerciseId: CONTAR, mood: "bien" })).status).toBe(401);
    expect((await GET(new Request("http://localhost/api/animo"))).status).toBe(401);
    as("22222222-2222-4222-8222-222222222222");
    expect((await post({ exerciseId: CONTAR, mood: "bien" })).status).toBe(401);
  });

  it("sin exerciseId, o con uno que no existe: 400 en castellano", async () => {
    as(ANA);
    const missing = await post({ mood: "bien" });
    expect(missing.status).toBe(400);
    expect((await missing.json()).error).toBe("Falta el ejercicio.");
    const unknown = await post({ exerciseId: "no-existe", mood: "bien" });
    expect(unknown.status).toBe(400);
    expect((await unknown.json()).error).toBe("Ese ejercicio no existe.");
  });

  it("opción que no está en la lista o frase de más de 140: 400", async () => {
    as(ANA);
    const bad = await post({ exerciseId: CONTAR, mood: "eufórico" });
    expect(bad.status).toBe(400);
    expect((await bad.json()).error).toBe("Elige cómo te ha ido.");
    const long = await post({ exerciseId: CONTAR, mood: "bien", note: "a".repeat(141) });
    expect(long.status).toBe(400);
    expect((await long.json()).error).toMatch(/140 caracteres/);
  });

  it("un ejercicio sin resolver: 409 «Primero resuelve el ejercicio.», y no se guarda nada", async () => {
    as(ANA);
    const res = await post({ exerciseId: CUENTA, mood: "perdido" }); // Ana only failed it
    expect(res.status).toBe(409);
    expect((await res.json()).error).toBe("Primero resuelve el ejercicio.");
    expect(await rows()).toEqual([]);
  });

  it("resuelto: 200; dos respuestas al mismo ejercicio dejan una sola fila (la última)", async () => {
    as(ANA);
    at(0);
    const first = await post({ exerciseId: CONTAR, mood: "perdido", note: "  Me ha costado el range  " });
    expect(first.status).toBe(200);
    expect(await first.json()).toMatchObject({ exerciseId: CONTAR, mood: "perdido", note: "Me ha costado el range" });
    at(90); // also after a long while: it is the same exercise
    const second = await post({ exerciseId: CONTAR, mood: "bien", note: "" });
    expect(await second.json()).toMatchObject({ exerciseId: CONTAR, mood: "bien", note: null });
    expect(await rows()).toEqual([{ studentId: ANA, exerciseId: CONTAR }]);
    expect((await own(CONTAR)).mood).toMatchObject({ mood: "bien", note: null });
    expect((await own(CUENTA)).mood).toBeNull();
  });

  it("el profesor lo sigue viendo igual: la última respuesta de cada alumno de las 2 últimas horas", async () => {
    const mood = await classMood();
    expect(mood.alumnos).toEqual([expect.objectContaining({ id: ANA, name: "Ana Alfa", mood: "bien" })]);
    expect(mood.resumen).toMatchObject({ bien: 1, perdido: 0 });
  });

  it("un alumno solo ve su propia respuesta, nunca la de otros", async () => {
    at(95);
    as(BRUNO);
    expect((await own(CONTAR)).mood).toBeNull(); // Ana's exercise: Bruno sees nothing
    await post({ exerciseId: CUENTA, mood: "frustrado", note: "El bucle no para" });
    const bruno = JSON.stringify([await own(), await own(CUENTA)]);
    expect(bruno).toContain("frustrado");
    for (const leak of ["Ana", ANA, "Me ha costado"]) expect(bruno).not.toContain(leak);
    as(ANA);
    const ana = JSON.stringify([await own(), await own(CUENTA)]);
    for (const leak of ["Bruno", BRUNO, "frustrado", "bucle"]) expect(ana).not.toContain(leak);
  });

  it("GET con un exerciseId vacío: 400", async () => {
    as(ANA);
    expect((await GET(new Request("http://localhost/api/animo?exerciseId="))).status).toBe(400);
  });
});
