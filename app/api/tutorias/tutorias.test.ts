// Office hours and messages to the teacher (#198), through the real routes.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as postFamilyCode } from "@/app/api/clase/familias/[studentId]/route";
import { PUT as putHorario } from "@/app/api/clase/tutorias/horario/route";
import { POST as postLeido } from "@/app/api/clase/tutorias/mensajes/[id]/leido/route";
import { POST as postRespuesta } from "@/app/api/clase/tutorias/mensajes/[id]/respuesta/route";
import { GET as getInbox } from "@/app/api/clase/tutorias/mensajes/route";
import { POST as postEntrar } from "@/app/api/familia/entrar/route";
import { pushTestSchema } from "@/lib/db/testing";
import { familyLimiter } from "@/lib/familia/acceso";
import { getStudentId } from "@/lib/session";
import { GET as getHorario } from "./horario/route";
import { GET as getMensajes, PATCH as patchMensajes, POST as postMensaje } from "./mensajes/route";

vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => {},
}));
vi.mock("@/lib/session", () => ({ getStudentId: vi.fn() }));

const ANA = "0b0e7c1e-6a3f-4c55-9d2e-5f1a2b3c4d5e";
const BRUNO = "11111111-2222-4333-8444-555555555555";
// Local dates (the timetable is in the server's time zone). 30/11/2026 is a Monday.
const monday = (h: number, m = 0) => new Date(2026, 10, 30, h, m);
const SLOTS = [
  { weekday: 1, start: "09:00", end: "13:00" },
  { weekday: 1, start: "16:00", end: "20:00" },
];

const json = (url: string, method: string, body: unknown, cookie?: string) =>
  new Request(url, {
    method,
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    body: JSON.stringify(body),
  });
const as = (studentId: string | null) => vi.mocked(getStudentId).mockResolvedValue(studentId);
const send = (body: string, cookie?: string) => postMensaje(json("http://localhost/api/tutorias/mensajes", "POST", { body }, cookie));
const mine = async (cookie?: string) =>
  (await (await getMensajes(new Request("http://localhost/api/tutorias/mensajes", { headers: cookie ? { cookie } : {} }))).json()) as {
    messages: { id: number; body: string; reply: string | null; readAt: string | null }[];
  };
const at = (date: Date) => vi.setSystemTime(date);
const idParams = (id: number | string) => ({ params: Promise.resolve({ id: String(id) }) });

let anaFamily = "";

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const { db, schema } = await pushTestSchema();
  await db.insert(schema.students).values([
    { id: ANA, name: "Ana Alfa" },
    { id: BRUNO, name: "Bruno Zeta" },
  ]);
  // Ana's family enters with a code made by the teacher.
  familyLimiter.resetAll();
  const made = await postFamilyCode(new Request("http://localhost", { method: "POST" }), { params: Promise.resolve({ studentId: ANA }) });
  const { code } = (await made.json()) as { code: string };
  const entered = await postEntrar(json("http://localhost/api/familia/entrar", "POST", { codigo: code }));
  anaFamily = entered.headers.get("set-cookie")!.split(";")[0];
});
afterAll(() => {
  vi.useRealTimers();
});
beforeEach(() => {
  as(ANA);
});

describe("horario de tutorías (#198)", () => {
  it("el profesor lo reemplaza entero y cualquiera puede verlo, con la zona horaria del servidor", async () => {
    at(monday(10));
    const put = await putHorario(json("http://localhost/api/clase/tutorias/horario", "PUT", { slots: SLOTS }));
    expect(put.status).toBe(200);
    const res = await getHorario();
    expect(await res.json()).toEqual({
      slots: SLOTS,
      openNow: true,
      nextOpen: monday(16).toISOString(),
      timeZone: expect.any(String),
    });
  });

  it("400 si dos tramos se solapan o un tramo no es válido (y el horario no cambia)", async () => {
    const overlap = await putHorario(json("http://localhost/api/clase/tutorias/horario", "PUT", { slots: [...SLOTS, { weekday: 1, start: "12:00", end: "17:00" }] }));
    expect(overlap.status).toBe(400);
    expect(await overlap.json()).toEqual({ error: "Hay tramos que se solapan." });
    const bad = await putHorario(json("http://localhost/api/clase/tutorias/horario", "PUT", { slots: [{ weekday: "lunes", start: "9", end: "10" }] }));
    expect(bad.status).toBe(400);
    expect(((await bad.json()) as { error: string }).error).toMatch(/día|hora/);
    expect(((await (await getHorario()).json()) as { slots: unknown[] }).slots).toEqual(SLOTS);
  });
});

describe("mensajes al profe (#198)", () => {
  it("fuera de horario, 409 con el horario; dentro, 200", async () => {
    at(monday(14));
    const closed = await send("¿Mañana hay examen?");
    expect(closed.status).toBe(409);
    expect(await closed.json()).toEqual({
      error: "El docente atiende mensajes en su horario: lunes de 09:00 a 13:00 y lunes de 16:00 a 20:00.",
    });

    at(monday(12, 59));
    const open = await send("¿Mañana hay examen?");
    expect(open.status).toBe(200);
    expect(await open.json()).toEqual({ id: expect.any(Number) });
  });

  it("como mucho 5 por hora y alumno: el 6.º da 429; la familia tiene su propio límite; pasada la hora, vuelve a poder", async () => {
    at(monday(16));
    as(BRUNO);
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      at(monday(16, i));
      statuses.push((await send(`Mensaje ${i + 1} de Bruno`)).status);
    }
    expect(statuses).toEqual([200, 200, 200, 200, 200, 429]);

    at(monday(17, 1)); // the first one is now more than an hour old
    expect((await send("Uno más de Bruno")).status).toBe(200);

    as(ANA);
    for (let i = 0; i < 5; i++) expect((await send(`De Ana ${i}`)).status).toBe(200);
    expect((await send("De Ana, el sexto")).status).toBe(429);
    // The same student's family counts apart.
    expect((await send("De la familia de Ana", anaFamily)).status).toBe(200);
  });

  it("un alumno no lee los mensajes de otro, ni los de su familia (ni la familia los del alumno)", async () => {
    as(ANA);
    const ana = (await mine()).messages.map((m) => m.body);
    expect(ana.length).toBeGreaterThan(0);
    expect(ana.every((b) => b.startsWith("De Ana") || b === "¿Mañana hay examen?")).toBe(true);

    const family = (await mine(anaFamily)).messages.map((m) => m.body);
    expect(family).toEqual(["De la familia de Ana"]);

    as(BRUNO);
    const bruno = (await mine()).messages.map((m) => m.body);
    expect(bruno.every((b) => b.includes("Bruno"))).toBe(true);
  });

  it("401 sin cookie de alumno ni de familia, o con la de un alumno que no existe; 400 sin texto o con más de 500 caracteres", async () => {
    at(monday(18));
    as(null);
    expect((await send("Hola")).status).toBe(401);
    as("22222222-3333-4444-8555-666666666666");
    expect((await send("Hola")).status).toBe(401);
    as(ANA);
    expect((await send("   ")).status).toBe(400);
    expect((await send("a".repeat(501))).status).toBe(400);
  });
});

describe("bandeja del profesor (#198)", () => {
  it("los no leídos primero; contestar marca como leído y el alumno ve la respuesta", async () => {
    at(monday(19));
    const inbox = (await (await getInbox()).json()) as { messages: { id: number; studentName: string; from: string; body: string; readAt: string | null }[] };
    expect(inbox.messages.length).toBeGreaterThan(5);
    const first = inbox.messages.find((m) => m.body === "¿Mañana hay examen?")!;
    expect(first).toMatchObject({ studentName: "Ana Alfa", from: "alumno", readAt: null });

    const replied = await postRespuesta(json("http://localhost", "POST", { reply: "No, el examen es el jueves." }), idParams(first.id));
    expect(await replied.json()).toEqual({ ok: true });
    const leido = inbox.messages.find((m) => m.body === "De la familia de Ana")!;
    expect((await postLeido(new Request("http://localhost", { method: "POST" }), idParams(leido.id))).status).toBe(200);

    const after = (await (await getInbox()).json()) as typeof inbox;
    const readIndex = (id: number) => after.messages.findIndex((m) => m.id === id);
    const unread = after.messages.filter((m) => m.readAt === null);
    expect(unread.length).toBe(after.messages.length - 2);
    expect(Math.min(readIndex(first.id), readIndex(leido.id))).toBeGreaterThanOrEqual(unread.length); // read ones at the end

    as(ANA);
    expect((await mine()).messages.find((m) => m.id === first.id)).toMatchObject({ reply: "No, el examen es el jueves.", readAt: expect.any(String) });
  });

  it("404 si el mensaje no existe y 400 si el id o la respuesta no valen", async () => {
    expect((await postRespuesta(json("http://localhost", "POST", { reply: "Hola" }), idParams(99999))).status).toBe(404);
    expect((await postRespuesta(json("http://localhost", "POST", { reply: "Hola" }), idParams("abc"))).status).toBe(400);
    expect((await postRespuesta(json("http://localhost", "POST", { reply: "" }), idParams(1))).status).toBe(400);
    expect((await postRespuesta(json("http://localhost", "POST", { reply: "a".repeat(1001) }), idParams(1))).status).toBe(400);
    expect((await postLeido(new Request("http://localhost", { method: "POST" }), idParams(99999))).status).toBe(404);
  });
});

describe("el «visto» de las respuestas del docente (#346)", () => {
  // The next Monday: the earlier tests have used up this Monday's 5 messages an hour.
  const nextMonday = (h: number, m = 0) => new Date(2026, 11, 7, h, m);
  type Inbox = { messages: { id: number; body: string; reply: string | null; replyReadAt: string | null }[] };
  const inbox = async () => (await (await getInbox()).json()) as Inbox;
  const vistos = (ids: number[], cookie?: string) => patchMensajes(json("http://localhost/api/tutorias/mensajes", "PATCH", { vistos: ids }, cookie));

  it("sin leer hasta que el alumno la ve; entonces el docente lo ve leído, y una respuesta nueva vuelve a estar sin leer", async () => {
    at(nextMonday(16, 30));
    as(ANA);
    const sent = (await (await send("¿Cuándo es la excursión?")).json()) as { id: number };
    at(nextMonday(19));
    await postRespuesta(json("http://localhost", "POST", { reply: "El viernes." }), idParams(sent.id));
    expect((await inbox()).messages.find((m) => m.id === sent.id)).toMatchObject({ reply: "El viernes.", replyReadAt: null });

    as(ANA);
    expect(await (await vistos([sent.id])).json()).toEqual({ marcados: 1 });
    const read = (await inbox()).messages.find((m) => m.id === sent.id)!;
    expect(read.replyReadAt).toEqual(expect.any(String));
    expect((await mine()).messages.find((m) => m.id === sent.id)).toMatchObject({ replyReadAt: read.replyReadAt });

    // Seen again: it keeps the first time.
    at(nextMonday(19, 30));
    await vistos([sent.id]);
    expect((await inbox()).messages.find((m) => m.id === sent.id)!.replyReadAt).toBe(read.replyReadAt);

    // A new reply is unseen again.
    await postRespuesta(json("http://localhost", "POST", { reply: "El viernes a las 9." }), idParams(sent.id));
    expect((await inbox()).messages.find((m) => m.id === sent.id)!.replyReadAt).toBeNull();
  });

  it("solo cuenta en sus propios mensajes con respuesta: ni los de otro alumno, ni los de su familia, ni los sin contestar", async () => {
    at(nextMonday(17));
    as(ANA);
    const own = (await (await send("Sin contestar todavía")).json()) as { id: number };
    as(BRUNO);
    const bruno = (await (await send("Soy Bruno")).json()) as { id: number };
    await postRespuesta(json("http://localhost", "POST", { reply: "Hola, Bruno." }), idParams(bruno.id));

    as(ANA);
    expect(await (await vistos([own.id, bruno.id])).json()).toEqual({ marcados: 0 });
    expect(await (await vistos([bruno.id], anaFamily)).json()).toEqual({ marcados: 0 });
    expect((await inbox()).messages.find((m) => m.id === bruno.id)!.replyReadAt).toBeNull();
  });

  it("401 sin alumno ni familia; 400 si no son ids", async () => {
    as(null);
    expect((await vistos([1])).status).toBe(401);
    as(ANA);
    expect((await patchMensajes(json("http://localhost/api/tutorias/mensajes", "PATCH", { vistos: ["x"] }))).status).toBe(400);
  });
});
