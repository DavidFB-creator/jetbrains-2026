// «Levantar la mano» (#219), through the real routes.
import { beforeAll, describe, expect, it, vi } from "vitest";
import { POST as lowerOne } from "@/app/api/clase/manos/[studentId]/bajar/route";
import { POST as lowerAll } from "@/app/api/clase/manos/bajar-todas/route";
import { GET as getHands } from "@/app/api/clase/manos/route";
import { pickRaisedHand } from "@/lib/clase/manos";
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
const CARLA = "33333333-2222-4333-8444-555555555555";
const start = new Date(2026, 10, 30, 10, 0);
const at = (minutes: number) => vi.setSystemTime(new Date(start.getTime() + minutes * 60_000));
const as = (studentId: string | null) => vi.mocked(getStudentId).mockResolvedValue(studentId);
const hand = (raised: unknown) =>
  POST(new Request("http://localhost/api/mano", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ raised }) }));
const mine = async () => (await (await GET()).json()) as { raised: boolean; since: string | null };
const hands = async () => ((await (await getHands()).json()) as { hands: { studentId: string; name: string }[] }).hands;
const params = (studentId: string) => ({ params: Promise.resolve({ studentId }) });

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const { db, schema } = await pushTestSchema();
  await db.insert(schema.students).values([
    { id: ANA, name: "Ana Alfa" },
    { id: BRUNO, name: "Bruno Zeta" },
    { id: CARLA, name: "Carla Beta" },
  ]);
});

describe("/api/mano y /api/clase/manos", () => {
  it("sin la cookie del alumno: 401; sin decir si sube o baja: 400", async () => {
    as(null);
    expect((await hand(true)).status).toBe(401);
    expect((await GET()).status).toBe(401);
    as(ANA);
    expect((await hand("sí")).status).toBe(400);
  });

  it("con 0 manos, «Sacar a alguien» dice «Nadie ha levantado la mano»", async () => {
    at(0);
    expect(await hands()).toEqual([]);
    expect(pickRaisedHand(await hands())).toEqual({ ok: false, message: "Nadie ha levantado la mano." });
  });

  it("levantarla dos veces no la duplica, y la lista va por orden de llegada", async () => {
    at(0);
    as(BRUNO);
    await hand(true);
    at(1);
    as(ANA);
    await hand(true);
    at(2);
    as(BRUNO);
    await hand(true); // again: keeps its first place
    expect((await hands()).map((h) => h.name)).toEqual(["Bruno Zeta", "Ana Alfa"]);
    expect(await mine()).toMatchObject({ raised: true });
  });

  it("«Sacar a alguien» solo elige entre las manos levantadas (Carla no la ha levantado)", async () => {
    const list = await hands();
    for (const r of [0, 0.25, 0.5, 0.75, 0.99]) {
      const picked = pickRaisedHand(list, () => r);
      expect(picked.ok && [ANA, BRUNO].includes(picked.hand.studentId)).toBe(true);
    }
  });

  it("un alumno no baja la mano de otro: solo la suya", async () => {
    as(CARLA);
    await hand(false); // Carla «lowers»: it is only ever her own hand
    expect((await hands()).map((h) => h.name)).toEqual(["Bruno Zeta", "Ana Alfa"]);
    as(ANA);
    await hand(false);
    expect((await hands()).map((h) => h.name)).toEqual(["Bruno Zeta"]);
    as(BRUNO);
    expect(await mine()).toMatchObject({ raised: true });
  });

  it("el profesor baja una o todas, y caducan solas a los 30 minutos", async () => {
    at(3);
    as(ANA);
    await hand(true);
    expect(await (await lowerOne(new Request("http://localhost", { method: "POST" }), params(BRUNO))).json()).toEqual({ lowered: 1 });
    expect((await hands()).map((h) => h.name)).toEqual(["Ana Alfa"]);
    expect((await lowerOne(new Request("http://localhost", { method: "POST" }), params("no-es-un-id"))).status).toBe(400);
    expect(await (await lowerAll()).json()).toEqual({ lowered: 1 });
    expect(await hands()).toEqual([]);
    at(10);
    await hand(true);
    at(39);
    expect(await hands()).toHaveLength(1);
    at(40);
    expect(await hands()).toEqual([]);
    expect(await mine()).toEqual({ raised: false, since: null });
  });
});
