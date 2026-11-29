import { describe, expect, it } from "vitest";
import { tDe } from "@/lib/i18n/traducir";
import errores from "@/lib/exercises/data/errores.json";
import { fraseGrupo } from "./GruposClase";

describe("«Errors repetits» como frase (#311)", () => {
  it("el número en «quién» y el verbo con el plural bien, en los tres idiomas", () => {
    expect(fraseGrupo("range_includes_end", 1, tDe("ca"))).toEqual({ quien: "1 alumne", que: "creu que `range(n)` inclou `n`" });
    expect(fraseGrupo("range_includes_end", 6, tDe("ca"))).toEqual({ quien: "6 alumnes", que: "creuen que `range(n)` inclou `n`" });
    expect(fraseGrupo("range_includes_end", 6, tDe("es"))).toEqual({ quien: "6 alumnos", que: "creen que `range(n)` incluye `n`" });
    expect(fraseGrupo("range_includes_end", 6, tDe("en"))).toEqual({ quien: "6 students", que: "think that `range(n)` includes `n`" });
    expect(fraseGrupo("assign_vs_compare", 1, tDe("en")).que).toBe("mixes up `=` and `==`");
  });

  it("todos los errores típicos tienen su frase, en singular y en plural", () => {
    for (const idioma of ["ca", "es", "en"] as const) {
      for (const { id } of errores) {
        for (const n of [1, 2]) expect(fraseGrupo(id, n, tDe(idioma)).que, `${idioma} ${id} ${n}`).not.toBeNull();
      }
    }
  });

  it("un error sin frase propia usa su nombre (que = null)", () => {
    expect(fraseGrupo("other", 3, tDe("es"))).toEqual({ quien: "3 alumnos", que: null });
  });
});
