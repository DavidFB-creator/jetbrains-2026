import { describe, expect, it } from "vitest";
import { aparienciaDesde, aparienciaSchema, describirApariencia, resolverApariencia } from "./apariencia";

const ANA = "0b0e7c1e-6a3f-4c55-9d2e-5f1a2b3c4d5e";
const valida = { color: "verde", ojos: "gafas", antena: "rayo", sombrero: null, traje: null, zapatos: null };

describe("apariencia de un alumnito (#214)", () => {
  it("la apariencia por defecto es estable: el mismo id da siempre la misma", () => {
    expect(aparienciaDesde(ANA)).toEqual(aparienciaDesde(ANA));
    expect(aparienciaSchema.safeParse(aparienciaDesde(ANA)).success).toBe(true);
  });

  it("y es variada: 60 alumnos distintos no salen todos iguales", () => {
    const ids = Array.from({ length: 60 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`);
    const vistas = new Set(ids.map((id) => JSON.stringify(aparienciaDesde(id))));
    expect(vistas.size).toBeGreaterThan(20);
    expect(new Set(ids.map((id) => aparienciaDesde(id).color)).size).toBe(8);
  });

  it("solo ids del catálogo: un color, unos ojos o una antena que no existen, texto libre o un objeto inventado → error", () => {
    expect(aparienciaSchema.safeParse(valida).success).toBe(true);
    expect(aparienciaSchema.safeParse({ ...valida, color: "dorado" }).success).toBe(false);
    expect(aparienciaSchema.safeParse({ ...valida, ojos: "<b>ojazos</b>" }).success).toBe(false);
    expect(aparienciaSchema.safeParse({ ...valida, antena: 3 }).success).toBe(false);
    expect(aparienciaSchema.safeParse({ ...valida, sombrero: "corona-de-oro" }).success).toBe(false);
    const extra = aparienciaSchema.safeParse({ ...valida, nivel: 99 });
    expect(extra.success).toBe(false);
    expect(extra.error?.issues[0]?.message).toContain("solo lleva");
  });

  it("las ranuras vacías pueden faltar: quedan a null", () => {
    expect(aparienciaSchema.parse({ color: "rojo", ojos: "redondos", antena: "bola" })).toEqual({
      color: "rojo",
      ojos: "redondos",
      antena: "bola",
      sombrero: null,
      traje: null,
      zapatos: null,
    });
  });

  it("una guardada que ya no vale (el catálogo cambió) vuelve a la de por defecto del alumno", () => {
    expect(resolverApariencia({ ...valida, color: "dorado" }, ANA)).toEqual(aparienciaDesde(ANA));
    expect(resolverApariencia(null, ANA)).toEqual(aparienciaDesde(ANA));
    expect(resolverApariencia(valida, ANA)).toEqual(valida);
  });

  it("la descripción para lectores de pantalla dice el color", () => {
    expect(describirApariencia(valida as Parameters<typeof describirApariencia>[0])).toBe("Alumnito verde");
  });
});
