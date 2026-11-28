// «¿Cómo os ha ido?» (#218), through the real routes.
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
const start = new Date(2026, 10, 30, 10, 0);
const at = (minutes: number) => vi.setSystemTime(new Date(start.getTime() + minutes * 60_000));
const as = (studentId: string | null) => vi.mocked(getStudentId).mockResolvedValue(studentId);
const post = (body: unknown) =>
  POST(new Request("http://localhost/api/animo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }));
const own = async () => (await (await GET()).json()) as { mood: { mood: string; note: string | null } | null };
const classMood = async () =>
  (await (await getClassMood()).json()) as { resumen: Record<string, number>; alumnos: { id: string; name: string; mood: string; note: string | null }[] };

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const { db, schema } = await pushTestSchema();
  await db.insert(schema.students).values([
    { id: ANA, name: "Ana Alfa" },
    { id: BRUNO, name: "Bruno Zeta" },
  ]);
});

describe("POST /api/animo", () => {
  it("sin la cookie del alumno (o con un alumno que no existe): 401", async () => {
    as(null);
    expect((await post({ mood: "bien" })).status).toBe(401);
    expect((await GET()).status).toBe(401);
    as("22222222-2222-4222-8222-222222222222");
    expect((await post({ mood: "bien" })).status).toBe(401);
  });

  it("opción que no está en la lista o frase de más de 140: 400 en castellano", async () => {
    as(ANA);
    const bad = await post({ mood: "eufórico" });
    expect(bad.status).toBe(400);
    expect((await bad.json()).error).toBe("Elige cómo te ha ido.");
    const long = await post({ mood: "bien", note: "a".repeat(141) });
    expect(long.status).toBe(400);
    expect((await long.json()).error).toMatch(/140 caracteres/);
  });

  it("como mucho 1 cada 30 minutos: la segunda respuesta reemplaza a la primera", async () => {
    as(ANA);
    at(0);
    expect((await post({ mood: "perdido", note: "  No entiendo el range  " })).status).toBe(200);
    at(20);
    const second = await post({ mood: "bien", note: "" });
    expect(await second.json()).toMatchObject({ mood: "bien", note: null });
    let mood = await classMood();
    expect(mood.alumnos).toEqual([expect.objectContaining({ id: ANA, mood: "bien", note: null })]);
    expect(mood.resumen).toMatchObject({ bien: 1, perdido: 0 });
    // More than 30 minutes after the last one: a new answer (the teacher still sees only the latest).
    at(55);
    await post({ mood: "cansado", note: "Mucho rato" });
    mood = await classMood();
    expect(mood.resumen).toMatchObject({ bien: 0, cansado: 1 });
    expect(mood.alumnos[0]).toMatchObject({ name: "Ana Alfa", mood: "cansado", note: "Mucho rato" });
  });

  it("un alumno solo ve su propio ánimo, nunca el de otros", async () => {
    at(60);
    as(BRUNO);
    expect((await own()).mood).toBeNull(); // Ana has answered, Bruno has not
    await post({ mood: "frustrado", note: "El bucle no para" });
    const bruno = JSON.stringify(await own());
    expect(bruno).toContain("frustrado");
    for (const leak of ["Ana", ANA, "cansado", "Mucho rato"]) expect(bruno).not.toContain(leak);
    as(ANA);
    const ana = JSON.stringify(await own());
    expect(ana).toContain("cansado");
    for (const leak of ["Bruno", BRUNO, "frustrado", "bucle"]) expect(ana).not.toContain(leak);
  });

  it("el profesor ve las últimas 2 horas: pasado ese rato, ya no cuenta", async () => {
    at(60 + 121);
    const mood = await classMood();
    expect(mood.alumnos).toEqual([]);
    expect(Object.values(mood.resumen).every((n) => n === 0)).toBe(true);
  });
});
