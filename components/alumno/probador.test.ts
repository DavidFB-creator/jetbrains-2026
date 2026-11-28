import { describe, expect, it } from "vitest";
import type { Apariencia } from "@/lib/alumnitos/apariencia";
import { hayCambios, probador, probadorInicial } from "./probador";

const BASE: Apariencia = { color: "verde", ojos: "redondos", antena: "radar", sombrero: null, traje: null, zapatos: null };

describe("probador de «Mi alumnito» (#221)", () => {
  it("probarse algo cambia el borrador, no lo guardado", () => {
    let p = probadorInicial(BASE);
    p = probador(p, { type: "color", valor: "morado" });
    p = probador(p, { type: "ojos", valor: "gafas" });
    p = probador(p, { type: "antena", valor: "rayo" });
    p = probador(p, { type: "objeto", ranura: "sombrero", id: "gorra" });
    expect(p.borrador).toEqual({ ...BASE, color: "morado", ojos: "gafas", antena: "rayo", sombrero: "gorra" });
    expect(p.guardada).toEqual(BASE);
    expect(hayCambios(p)).toBe(true);
  });

  it("Cancelar no guarda: vuelve a lo guardado", () => {
    let p = probadorInicial(BASE);
    p = probador(p, { type: "color", valor: "rojo" });
    p = probador(p, { type: "objeto", ranura: "traje", id: "capa" });
    p = probador(p, { type: "cancelar" });
    expect(p.borrador).toEqual(BASE);
    expect(p.guardada).toEqual(BASE);
    expect(hayCambios(p)).toBe(false);
  });

  it("«Ninguno» quita el objeto de esa ranura y deja las otras", () => {
    let p = probadorInicial({ ...BASE, sombrero: "gorra", zapatos: "botas" });
    p = probador(p, { type: "objeto", ranura: "sombrero", id: null });
    expect(p.borrador.sombrero).toBeNull();
    expect(p.borrador.zapatos).toBe("botas");
  });

  it("al guardar, lo probado pasa a ser lo guardado, y Cancelar ya vuelve ahí", () => {
    let p = probadorInicial(BASE);
    p = probador(p, { type: "color", valor: "azul" });
    p = probador(p, { type: "guardada", apariencia: p.borrador });
    expect(p.guardada.color).toBe("azul");
    expect(hayCambios(p)).toBe(false);
    p = probador(p, { type: "color", valor: "rosa" });
    p = probador(p, { type: "cancelar" });
    expect(p.borrador.color).toBe("azul");
  });

  it("volver a elegir lo mismo que estaba guardado no cuenta como cambio", () => {
    let p = probadorInicial(BASE);
    p = probador(p, { type: "color", valor: "rojo" });
    p = probador(p, { type: "color", valor: "verde" });
    expect(hayCambios(p)).toBe(false);
  });
});
