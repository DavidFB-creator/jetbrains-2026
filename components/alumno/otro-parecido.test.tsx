import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { OtroParecidoProvider } from "./otro-parecido";
import { Correcto } from "./resultado-panel";
import { ProveedorIdioma } from "@/lib/i18n/cliente";
import { es } from "@/lib/i18n/es";

// These tests read the Spanish texts: the components get them from the language provider (#272).
const enCastellano = (node: ReactNode) =>
  renderToStaticMarkup(
    <ProveedorIdioma idioma="es" diccionario={es}>
      {node}
    </ProveedorIdioma>,
  );

// The mood question loads from /api/animo after mounting: a marker says whether it is there.
vi.mock("./animo", () => ({ AnimoEjercicio: () => <p>pregunta-animo</p> }));

const panel = (retoId: string | null, esReto = false) =>
  enCastellano(
    <OtroParecidoProvider retoId={retoId} esReto={esReto}>
      <Correcto nextExerciseId="siguiente" semilla="contar-hasta-5">
        Tu programa imprime justo lo que se esperaba.
      </Correcto>
    </OtroParecidoProvider>,
  );

describe("«Otro parecido» en el panel de acierto (#262)", () => {
  it("con un reto pendiente del mismo error, sale junto a «Siguiente ejercicio» y abre ese reto", () => {
    const html = panel("el-tren-de-vagones");
    expect(html).toContain("Siguiente ejercicio");
    expect(html).toContain("Otro parecido");
    expect(html).toContain('href="/alumno?reto=el-tren-de-vagones"');
  });

  it("sin retos pendientes, no hay botón", () => {
    const html = panel(null);
    expect(html).toContain("Siguiente ejercicio");
    expect(html).not.toContain("Otro parecido");
  });

  it("en un reto del banco no se pregunta «¿Cómo te ha ido?» (es de los 8 de la clase)", () => {
    expect(panel(null)).toContain("pregunta-animo");
    expect(panel("el-tren-de-vagones", true)).not.toContain("pregunta-animo");
  });
});
