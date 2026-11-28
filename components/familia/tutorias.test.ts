import { describe, expect, it } from "vitest";
import { cuando, describirTramo, estadoHorario, proximaTutoria, respuestasSinVer, ultimoDia, type OwnMessage } from "./tutorias";

const TZ = "Europe/Madrid";
const mensaje = (id: number, reply: string | null): OwnMessage => ({
  id,
  body: "Hola",
  createdAt: "2026-11-28T15:00:00.000Z",
  readAt: null,
  reply,
  repliedAt: reply ? "2026-11-28T16:00:00.000Z" : null,
});

describe("horario de tutorías en palabras (#200)", () => {
  it("describe un tramo", () => {
    expect(describirTramo({ weekday: 2, start: "16:00", end: "17:00" })).toBe("martes de 16:00 a 17:00");
  });

  it("la próxima tutoría, en la zona horaria del servidor: «martes 16:00»", () => {
    // 2026-12-01 is a Tuesday; 15:00 UTC is 16:00 in Madrid.
    expect(proximaTutoria("2026-12-01T15:00:00.000Z", TZ)).toBe("martes 16:00");
  });

  it("abierto: «Ahora está atendiendo», sin la próxima apertura (que apuntaría a la semana que viene)", () => {
    const estado = estadoHorario({ slots: [], openNow: true, nextOpen: "2026-12-08T15:00:00.000Z", timeZone: TZ });
    expect(estado).toEqual({ abierto: true, texto: "Ahora está atendiendo" });
  });

  it("cerrado: la próxima tutoría; sin horario, lo dice", () => {
    expect(estadoHorario({ slots: [], openNow: false, nextOpen: "2026-12-01T15:00:00.000Z", timeZone: TZ }).texto).toBe(
      "Próxima tutoría: martes 16:00",
    );
    expect(estadoHorario({ slots: [], openNow: false, nextOpen: null, timeZone: TZ }).texto).toMatch(/todavía no ha puesto horario/);
  });

  it("con una zona que Intl no conoce («local»), usa la del navegador en vez de fallar", () => {
    expect(() => proximaTutoria("2026-12-01T15:00:00.000Z", "local")).not.toThrow();
    expect(() => cuando("2026-12-01T15:00:00.000Z", "local")).not.toThrow();
  });

  it("fecha corta de un mensaje", () => {
    expect(cuando("2026-11-28T15:05:00.000Z", TZ)).toMatch(/28 nov.*16:05/);
  });
});

describe("último día que trabajó (#200)", () => {
  const ahora = new Date("2026-11-28T18:00:00.000Z"); // Saturday, 19:00 in Madrid
  it("hoy, ayer o el día de la semana con la fecha", () => {
    expect(ultimoDia("2026-11-28T09:00:00.000Z", ahora, TZ)).toBe("hoy");
    expect(ultimoDia("2026-11-27T09:00:00.000Z", ahora, TZ)).toBe("ayer");
    expect(ultimoDia("2026-11-25T09:00:00.000Z", ahora, TZ)).toBe("el miércoles 25 de noviembre");
  });
});

describe("respuestas nuevas (#200)", () => {
  it("solo las que tienen respuesta y este navegador aún no ha enseñado", () => {
    const mensajes = [mensaje(1, null), mensaje(2, "Claro, el lunes lo vemos."), mensaje(3, "Gracias a vosotros.")];
    expect(respuestasSinVer(mensajes, new Set([3]))).toEqual([2]);
    expect(respuestasSinVer(mensajes, new Set([2, 3]))).toEqual([]);
  });
});
