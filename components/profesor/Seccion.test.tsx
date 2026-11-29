import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Seccion } from "./Seccion";

const AYUDA = "Cómo dicen que se sienten, en las 2 últimas horas.";

describe("bloques del panel del profesor (#241, #257)", () => {
  it.each([
    ["fijo", false],
    ["plegable", true],
  ])("%s: la explicación está detrás de su «?», no a la vista", (_, plegable) => {
    const html = renderToStaticMarkup(
      <Seccion id="animo-titulo" titulo="¿Cómo os ha ido?" ayuda={AYUDA} plegable={plegable} abierta>
        <p>Contenido</p>
      </Seccion>,
    );
    expect(html).toContain('aria-label="Qué es esto"');
    expect(html).toMatch(new RegExp(`<p id="[^"]+" hidden="" [^>]*>${AYUDA}</p>`));
    expect(html).toContain("<p>Contenido</p>");
  });
});
