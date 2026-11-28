import { describe, expect, it } from "vitest";
import { findOverlap, isOpen, slotsSchema } from "../lib/tutorias/horario";
import { demoSlots, familiesSummary, familyCookie, FAMILY_STUDENT, MESSAGES } from "./demo-familias";

// Local dates (the timetable is in the server's local time).
const at = (y: number, m: number, d: number, h: number, min = 0) => new Date(y, m - 1, d, h, min);

describe("horario de tutorías de la demo (#202)", () => {
  it.each([
    ["un sábado por la tarde", at(2026, 11, 28, 17, 30)],
    ["un lunes a las 16:30 (mismo día que un tramo fijo)", at(2026, 11, 30, 16, 30)],
    ["un miércoles a primera hora", at(2026, 12, 2, 0, 15)],
    ["a las 23:40 (el tramo no cruza la medianoche)", at(2026, 11, 28, 23, 40)],
  ])("%s: está abierto ahora, es válido y no se solapa", (_, now) => {
    const slots = demoSlots(now);
    expect(isOpen(slots, now)).toBe(true);
    expect(slotsSchema.safeParse(slots).success).toBe(true);
    expect(findOverlap(slots)).toBeNull();
  });

  it("de una hora antes a tres después, y los tramos fijos de lunes y miércoles", () => {
    expect(demoSlots(at(2026, 11, 28, 17, 30))).toEqual([
      { weekday: 1, start: "16:00", end: "17:00" },
      { weekday: 3, start: "16:00", end: "17:00" },
      { weekday: 6, start: "16:00", end: "20:00" },
    ]);
    expect(demoSlots(at(2026, 11, 28, 22, 10)).at(-1)).toEqual({ weekday: 6, start: "21:00", end: "23:59" });
  });

  it("sigue abierto durante la demo si se prepara 15 minutos antes", () => {
    const prepared = at(2026, 11, 28, 18, 50);
    const slots = demoSlots(prepared);
    for (const minutes of [15, 20, 25]) expect(isOpen(slots, new Date(prepared.getTime() + minutes * 60_000))).toBe(true);
  });
});

describe("lo que imprime demo:preparar (#202)", () => {
  const base = {
    slots: [{ weekday: 6, start: "16:00", end: "20:00" }],
    openNow: true,
    code: "ABCDEFGHJK",
    url: "/familia/entrar?codigo=ABCDEFGHJK",
    summary: { solved: 2, working: 1, ms: 12 },
    leaked: [],
  };

  it("todo bien: horario abierto, mensajes, resumen limpio y la dirección con el código", () => {
    const { lines, ok } = familiesSummary(base, "http://localhost:3000");
    expect(ok).toBe(true);
    expect(lines.join("\n")).toContain("(abierto ahora)");
    expect(lines.join("\n")).toContain(`2 entendidos y 1 en marcha, en 12 ms, sin diagnósticos ni soluciones`);
    expect(lines.at(-1)).toBe(`   Familia:  http://localhost:3000/familia/entrar?codigo=ABCDEFGHJK   · código de familia (${FAMILY_STUDENT}): ABCDEFGHJK`);
  });

  it("si el resumen trajera algo prohibido, o el horario estuviera cerrado, lo dice con ❌", () => {
    expect(familiesSummary({ ...base, leaked: ["category"] }, "x").ok).toBe(false);
    expect(familiesSummary({ ...base, leaked: ["category"] }, "x").lines.join("\n")).toContain("❌");
    expect(familiesSummary({ ...base, openNow: false }, "x").ok).toBe(false);
  });

  it("saca la cookie familia de las cabeceras Set-Cookie", () => {
    expect(familyCookie(["otra=1; Path=/", "familia=abc.def; Path=/; HttpOnly"])).toBe("familia=abc.def");
    expect(familyCookie(["otra=1"])).toBeNull();
  });

  it("los mensajes sembrados no llevan código ni la solución", () => {
    for (const text of Object.values(MESSAGES)) {
      expect(text).not.toMatch(/range\(|print\(|=/);
      expect(text.length).toBeLessThanOrEqual(500);
    }
  });
});
