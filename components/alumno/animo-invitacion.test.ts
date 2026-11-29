import { describe, expect, it } from "vitest";
import { debeInvitar, INVITAR_TRAS_MS, msHastaInvitar } from "./animo-invitacion";

const MIN = 60_000;
const base = { todoResuelto: false, inicioMs: 0, ahoraMs: 0, cerrada: false, ultimaRespuestaMs: null };

describe("invitación de «¿Cómo te ha ido?» (#222)", () => {
  it("a los 20 minutos de sesión, no antes", () => {
    expect(debeInvitar({ ...base, ahoraMs: 19 * MIN })).toBe(false);
    expect(debeInvitar({ ...base, ahoraMs: 20 * MIN })).toBe(true);
  });

  it("en cuanto lo ha resuelto todo, aunque no hayan pasado los 20 minutos", () => {
    expect(debeInvitar({ ...base, ahoraMs: 3 * MIN, todoResuelto: true })).toBe(true);
  });

  it("si la ha cerrado, no vuelve en esa sesión", () => {
    expect(debeInvitar({ ...base, ahoraMs: 60 * MIN, todoResuelto: true, cerrada: true })).toBe(false);
  });

  it("si ya contestó en las últimas 2 horas, no la vuelve a pedir; después, sí", () => {
    expect(debeInvitar({ ...base, ahoraMs: 30 * MIN, ultimaRespuestaMs: 25 * MIN })).toBe(false);
    expect(debeInvitar({ ...base, ahoraMs: 200 * MIN, ultimaRespuestaMs: 25 * MIN })).toBe(true);
  });

  it("cuánto falta para los 20 minutos", () => {
    expect(msHastaInvitar(0, 5 * MIN)).toBe(INVITAR_TRAS_MS - 5 * MIN);
    expect(msHastaInvitar(0, 40 * MIN)).toBe(0);
  });
});
