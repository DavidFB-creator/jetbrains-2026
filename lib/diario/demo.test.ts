import { describe, expect, it } from "vitest";
import { tDe } from "@/lib/i18n/traducir";
import { DIARIO_DEMO, textoEntrada } from "./demo";

describe("la entrada del diario de la clase simulada (#357)", () => {
  it("sale en el idioma de quien la lee", () => {
    expect(textoEntrada(DIARIO_DEMO, tDe("ca"))).toBe("Avui hem vist que `range(5)` compta 5 nombres començant pel 0: del 0 al 4, i el 5 no hi entra.");
    expect(textoEntrada(DIARIO_DEMO, tDe("en"))).toMatch(/^Today we saw that `range\(5\)`/);
    expect(textoEntrada(DIARIO_DEMO, tDe("es"))).toMatch(/^Hoy hemos visto que `range\(5\)`/);
  });

  it("lo que escribe el docente se queda como lo escribe", () => {
    expect(textoEntrada("Avui hem fet bucles", tDe("en"))).toBe("Avui hem fet bucles");
  });
});
