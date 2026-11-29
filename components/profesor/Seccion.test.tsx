import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Seccion } from "./Seccion";
import { enIdioma } from "@/lib/i18n/pruebas";

/** Rendered in Spanish, the language these tests were written in (#273). */
const enEs = (node: Parameters<typeof enIdioma>[0]) => renderToStaticMarkup(enIdioma(node));

const AYUDA = "Cómo dicen que se sienten, en las 2 últimas horas.";

describe("bloques del panel del profesor (#241, #257)", () => {
  it.each([
    ["fijo", false],
    ["plegable", true],
  ])("%s: la explicación está detrás de su «?», no a la vista", (_, plegable) => {
    const html = enEs(
      <Seccion id="animo-titulo" titulo="¿Cómo os ha ido?" ayuda={AYUDA} plegable={plegable} abierta>
        <p>Contenido</p>
      </Seccion>,
    );
    expect(html).toContain('aria-label="¿Qué es esto?"');
    expect(html).toMatch(new RegExp(`<p id="[^"]+" hidden="" [^>]*>${AYUDA}</p>`));
    expect(html).toContain("<p>Contenido</p>");
  });

  it.each([
    ["fijo", false],
    ["plegable", true],
  ])("%s: el «?» va justo detrás del título, fuera del <h2> y sin poder quedarse solo en una línea (#287)", (_, plegable) => {
    const html = enEs(
      <Seccion id="animo-titulo" titulo="¿Cómo os ha ido?" ayuda={AYUDA} plegable={plegable}>
        <p>Contenido</p>
      </Seccion>,
    );
    // The heading, a no-break space and the «?» button, in that order and in the same line box.
    expect(html).toMatch(/<h2 id="animo-titulo"[^>]*class="inline [^"]*">¿Cómo os ha ido\?<\/h2> <button[^>]*aria-label="¿Qué es esto\?"/);
    // Folded, the «?» is in the <summary>, next to the heading, not inside the folded body.
    if (plegable) expect(html.indexOf('aria-label="¿Qué es esto?"')).toBeLessThan(html.indexOf("</summary>"));
  });
});
