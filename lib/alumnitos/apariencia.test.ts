import { describe, expect, it } from "vitest";
import { aparienciaDesde, aparienciaSchema, describirApariencia, resolverApariencia, type Apariencia } from "./apariencia";

const ANA = "0b0e7c1e-6a3f-4c55-9d2e-5f1a2b3c4d5e";
const valida: Apariencia = { color: "verde", sombrero: null, cuello: null, zapatos: null, mano: null };

describe("apariencia del Kodee de cada alumno (#214)", () => {
  it("la apariencia por defecto es estable: el mismo id da siempre la misma", () => {
    expect(aparienciaDesde(ANA)).toEqual(aparienciaDesde(ANA));
    expect(aparienciaSchema.safeParse(aparienciaDesde(ANA)).success).toBe(true);
  });

  it("y es variada: 60 alumnos distintos salen con los 12 colores", () => {
    const ids = Array.from({ length: 60 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`);
    expect(new Set(ids.map((id) => aparienciaDesde(id).color)).size).toBe(12);
  });

  it("solo ids del catálogo: un color que no existe, texto libre, un objeto inventado o una clave de más → error", () => {
    expect(aparienciaSchema.safeParse(valida).success).toBe(true);
    expect(aparienciaSchema.safeParse({ ...valida, color: "dorado-brillante" }).success).toBe(false);
    expect(aparienciaSchema.safeParse({ ...valida, color: "<b>verde</b>" }).success).toBe(false);
    expect(aparienciaSchema.safeParse({ ...valida, sombrero: "corona-de-oro" }).success).toBe(false);
    expect(aparienciaSchema.safeParse({ ...valida, mano: 3 }).success).toBe(false);
    const extra = aparienciaSchema.safeParse({ ...valida, nivel: 99 });
    expect(extra.success).toBe(false);
    expect(extra.error?.issues[0]?.message).toContain("solo lleva");
  });

  it("las ranuras vacías pueden faltar: quedan a null", () => {
    expect(aparienciaSchema.parse({ color: "rojo" })).toEqual({ color: "rojo", sombrero: null, cuello: null, zapatos: null, mano: null });
  });

  it("lo que ya no vale se cae campo a campo (#242): un color que ya no existe vuelve al de por defecto y lo demás se queda", () => {
    expect(resolverApariencia({ ...valida, color: "dorado-brillante", sombrero: "gorra-beisbol" }, ANA)).toEqual({
      ...valida,
      color: aparienciaDesde(ANA).color,
      sombrero: "gorra-beisbol",
    });
    // One saved in the old format (eyes and antenna): it keeps its colour, without items.
    expect(resolverApariencia({ color: "verde", ojos: "gafas", antena: "rayo" }, ANA)).toEqual(valida);
    expect(resolverApariencia(null, ANA)).toEqual(aparienciaDesde(ANA));
    expect(resolverApariencia("roto", ANA)).toEqual(aparienciaDesde(ANA));
    expect(resolverApariencia(valida, ANA)).toEqual(valida);
  });

  it("un alumno con un id de cuello que ya no existe se pinta sin él, y conserva lo demás (#242)", () => {
    const guardada = { color: "rosa", sombrero: "corona-carton", cuello: "cuello-que-ya-no-existe", zapatos: "patines", mano: "globo" };
    expect(resolverApariencia(guardada, ANA)).toEqual({ color: "rosa", sombrero: "corona-carton", cuello: null, zapatos: "patines", mano: "globo" });
  });

  it("la descripción para lectores de pantalla dice que es Kodee y su color", () => {
    expect(describirApariencia(valida)).toBe("Kodee verde");
  });
});
