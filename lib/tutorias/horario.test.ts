import { describe, expect, it } from "vitest";
import { closedMessage, findOverlap, isOpen, nextOpening, officeHoursStatus, slotsSchema } from "./horario";

// Local dates, so the tests don't depend on the machine's time zone. 30/11/2026 is a Monday.
const monday = (h: number, m = 0) => new Date(2026, 10, 30, h, m);
const SLOTS = [
  { weekday: 3, start: "10:00", end: "11:00" },
  { weekday: 1, start: "16:00", end: "17:00" },
];

describe("horario de tutorías (#198)", () => {
  it("valida los tramos: día 1–7, HH:MM, inicio antes que fin y sin solaparse", () => {
    expect(slotsSchema.safeParse(SLOTS).success).toBe(true);
    expect(slotsSchema.safeParse([{ weekday: 8, start: "10:00", end: "11:00" }]).success).toBe(false);
    expect(slotsSchema.safeParse([{ weekday: 1, start: "9:00", end: "11:00" }]).success).toBe(false);
    expect(slotsSchema.safeParse([{ weekday: 1, start: "11:00", end: "10:00" }]).success).toBe(false);
    const overlap = slotsSchema.safeParse([...SLOTS, { weekday: 1, start: "16:30", end: "18:00" }]);
    expect(overlap.success).toBe(false);
    // A key: the route translates it into the teacher's language (#273).
    expect(overlap.error?.issues[0]?.message).toBe("profesor.api.horarioSolape");
  });

  it("dos tramos seguidos (uno acaba cuando empieza el otro) no se solapan", () => {
    expect(findOverlap([...SLOTS, { weekday: 1, start: "17:00", end: "18:00" }])).toBeNull();
  });

  it("abierto desde el inicio hasta justo antes del fin, en el día que toca", () => {
    expect(isOpen(SLOTS, monday(16))).toBe(true);
    expect(isOpen(SLOTS, monday(16, 59))).toBe(true);
    expect(isOpen(SLOTS, monday(17))).toBe(false);
    expect(isOpen(SLOTS, monday(15, 59))).toBe(false);
    expect(isOpen(SLOTS, new Date(2026, 11, 1, 16, 30))).toBe(false); // martes
  });

  it("nextOpen: el siguiente inicio de tramo después de ahora, también la semana que viene", () => {
    expect(nextOpening(SLOTS, monday(9))).toEqual(monday(16));
    expect(nextOpening(SLOTS, monday(16, 30))).toEqual(new Date(2026, 11, 2, 10)); // miércoles
    expect(nextOpening([{ weekday: 1, start: "08:00", end: "09:00" }], monday(10))).toEqual(new Date(2026, 11, 7, 8));
    expect(nextOpening([], monday(10))).toBeNull();
  });

  it("la respuesta dice la zona horaria del servidor, y el 409 dice el horario", () => {
    const status = officeHoursStatus(SLOTS, monday(16, 30));
    expect(status).toMatchObject({ openNow: true, timeZone: expect.any(String) });
    expect(status.slots[0]).toEqual({ weekday: 1, start: "16:00", end: "17:00" }); // lunes primero
    expect(closedMessage(SLOTS)).toBe("El docente atiende mensajes en su horario: lunes de 16:00 a 17:00 y miércoles de 10:00 a 11:00.");
    expect(closedMessage([])).toBe("El docente atiende mensajes en su horario: todavía no ha publicado ninguno.");
  });
});
