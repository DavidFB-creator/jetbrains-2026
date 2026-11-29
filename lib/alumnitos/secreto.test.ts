import { describe, expect, it } from "vitest";
import { aparienciaSchemaPara, resolverApariencia, type Apariencia } from "./apariencia";
import { veSecreto } from "./secreto";

const ID = "0b0e7c1e-6a3f-4c55-9d2e-5f1a2b3c4d5e";
const CAPIBARA: Apariencia = { color: "capibara", sombrero: "capucha-capibara", cuello: "bufanda", zapatos: "botas-montana", mano: "mandarina" };

describe("quién ve el disfraz secreto de capibara (#259)", () => {
  it("el primer nombre es María, sin mayúsculas ni tildes", () => {
    for (const nombre of ["María", "maria", "María José", "MARÍA López", "  maría  "]) expect(veSecreto(nombre), nombre).toBe(true);
  });

  it("y nadie más: ni Mariana, ni Ana María, ni un nombre vacío", () => {
    for (const nombre of ["Mariana", "Ana María", "Marie", "Mar", "", null, undefined]) expect(veSecreto(nombre), String(nombre)).toBe(false);
  });

  it("el esquema solo acepta las piezas secretas para quien las ve", () => {
    expect(aparienciaSchemaPara(true).safeParse(CAPIBARA).success).toBe(true);
    expect(aparienciaSchemaPara(false).safeParse(CAPIBARA).success).toBe(false);
  });

  it("resolverApariencia se las quita a quien no le corresponden, y deja lo demás", () => {
    expect(resolverApariencia(CAPIBARA, ID, true)).toEqual(CAPIBARA);
    const sin = resolverApariencia(CAPIBARA, ID, false);
    expect(sin).toMatchObject({ sombrero: null, cuello: "bufanda", zapatos: "botas-montana", mano: null });
    expect(sin.color).not.toBe("capibara");
    expect(resolverApariencia(CAPIBARA, ID)).toEqual(sin); // sin decirlo, como si no fuera María
  });
});
