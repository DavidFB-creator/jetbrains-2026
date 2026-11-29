import { describe, expect, it } from "vitest";
import { tDe } from "@/lib/i18n/traducir";
import { cuando, describirTramo, estadoHorario, proximaTutoria, respuestasSinVer, ultimoDia, type OwnMessage } from "./tutorias";

const TZ = "Europe/Madrid";
const es = tDe("es");
const mensaje = (id: number, reply: string | null): OwnMessage => ({
  id,
  body: "Hola",
  createdAt: "2026-11-28T15:00:00.000Z",
  readAt: null,
  reply,
  repliedAt: reply ? "2026-11-28T16:00:00.000Z" : null,
  replyReadAt: null,
});

describe("horario de tutorías en palabras (#200)", () => {
  it("describe un tramo", () => {
    expect(describirTramo({ weekday: 2, start: "16:00", end: "17:00" }, es, "es")).toBe("martes de 16:00 a 17:00");
  });

  it("la próxima tutoría, en la zona horaria del servidor: «martes 16:00»", () => {
    // 2026-12-01 is a Tuesday; 15:00 UTC is 16:00 in Madrid.
    expect(proximaTutoria("2026-12-01T15:00:00.000Z", TZ, "es")).toBe("martes 16:00");
  });

  it("abierto: «Ahora el profe atiende mensajes», sin la próxima apertura (que apuntaría a la semana que viene)", () => {
    const estado = estadoHorario({ slots: [], openNow: true, nextOpen: "2026-12-08T15:00:00.000Z", timeZone: TZ }, es, "es");
    expect(estado).toEqual({ abierto: true, texto: "Ahora el docente atiende mensajes" });
  });

  it("cerrado: la próxima tutoría; sin horario, lo dice", () => {
    expect(estadoHorario({ slots: [], openNow: false, nextOpen: "2026-12-01T15:00:00.000Z", timeZone: TZ }, es, "es").texto).toBe(
      "Próxima tutoría: martes 16:00",
    );
    expect(estadoHorario({ slots: [], openNow: false, nextOpen: null, timeZone: TZ }, es, "es").texto).toMatch(/todavía no ha puesto horario/);
  });

  it("con una zona que Intl no conoce («local»), usa la del navegador en vez de fallar", () => {
    expect(() => proximaTutoria("2026-12-01T15:00:00.000Z", "local", "es")).not.toThrow();
    expect(() => cuando("2026-12-01T15:00:00.000Z", "es", "local")).not.toThrow();
  });

  it("fecha corta de un mensaje", () => {
    expect(cuando("2026-11-28T15:05:00.000Z", "es", TZ)).toMatch(/28 nov.*16:05/);
  });

  // #272: the same in Catalan and in British English.
  it("en catalán y en inglés, con los días y las fechas de cada lengua", () => {
    const tramo = { weekday: 2, start: "16:00", end: "17:00" };
    expect(describirTramo(tramo, tDe("ca"), "ca")).toBe("dimarts de 16:00 a 17:00");
    expect(describirTramo(tramo, tDe("en"), "en")).toBe("Tuesday from 16:00 to 17:00");
    const cerrado = { slots: [], openNow: false, nextOpen: "2026-12-01T15:00:00.000Z", timeZone: TZ };
    expect(estadoHorario(cerrado, tDe("ca"), "ca").texto).toBe("Pròxima tutoria: dimarts 16:00");
    expect(estadoHorario(cerrado, tDe("en"), "en").texto).toBe("Next office hours: Tuesday 16:00");
    expect(cuando("2026-11-28T15:05:00.000Z", "en", TZ)).toMatch(/28 Nov.*16:05/);
  });
});

describe("último día que trabajó (#200)", () => {
  const ahora = new Date("2026-11-28T18:00:00.000Z"); // Saturday, 19:00 in Madrid
  it("hoy, ayer o el día de la semana con la fecha", () => {
    expect(ultimoDia("2026-11-28T09:00:00.000Z", ahora, es, "es", TZ)).toBe("hoy");
    expect(ultimoDia("2026-11-27T09:00:00.000Z", ahora, es, "es", TZ)).toBe("ayer");
    expect(ultimoDia("2026-11-25T09:00:00.000Z", ahora, es, "es", TZ)).toBe("el miércoles 25 de noviembre");
  });

  it("en catalán y en inglés (#272)", () => {
    expect(ultimoDia("2026-11-28T09:00:00.000Z", ahora, tDe("ca"), "ca", TZ)).toBe("avui");
    expect(ultimoDia("2026-11-25T09:00:00.000Z", ahora, tDe("ca"), "ca", TZ)).toBe("el dimecres 25 de novembre");
    expect(ultimoDia("2026-11-27T09:00:00.000Z", ahora, tDe("en"), "en", TZ)).toBe("yesterday");
    expect(ultimoDia("2026-11-25T09:00:00.000Z", ahora, tDe("en"), "en", TZ)).toBe("on Wednesday 25 November");
  });
});

describe("respuestas nuevas (#200)", () => {
  it("solo las que tienen respuesta y este navegador aún no ha enseñado", () => {
    const mensajes = [mensaje(1, null), mensaje(2, "Claro, el lunes lo vemos."), mensaje(3, "Gracias a vosotros.")];
    expect(respuestasSinVer(mensajes, new Set([3]))).toEqual([2]);
    expect(respuestasSinVer(mensajes, new Set([2, 3]))).toEqual([]);
  });
});
