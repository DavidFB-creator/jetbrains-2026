import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { describirApariencia, type Apariencia } from "@/lib/alumnitos/apariencia";
import { MiAlumnito } from "./mi-alumnito";

const ROJO: Apariencia = { color: "rojo", sombrero: "gorro-lana", cuello: "pajarita", zapatos: "zapatos-claque", mano: "globo" };

describe("vestidor «Mi alumnito» (#257)", () => {
  const html = renderToStaticMarkup(
    <MiAlumnito inicial={ROJO} elegido>
      <span />
    </MiAlumnito>,
  );
  const descripcion = describirApariencia(ROJO);

  it("lo que lleva no se repite en pantalla: ya se ve en el dibujo", () => {
    expect(descripcion).toBe("Kodee rojo con gorro de lana con pompón, pajarita, zapatos de claqué y un globo");
    // Una vez como etiqueta del dibujo y otra en el aviso para lectores de pantalla, oculto a la vista.
    expect(html).toContain(`role="img" aria-label="${descripcion}"`);
    expect(html).toContain(`<p aria-live="polite" class="sr-only">${descripcion}</p>`);
    expect(html.split(descripcion)).toHaveLength(3);
  });
});
