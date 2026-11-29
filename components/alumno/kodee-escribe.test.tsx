import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { KodeeEscribe, PAUSA_ESCRITURA_MS } from "./kodee-escribe";

describe("Kodee escribe mientras el alumno escribe en el Tutor (#323)", () => {
  it("quieto: la pose de siempre y sin puntos", () => {
    const html = renderToStaticMarkup(<KodeeEscribe escribiendo={false} />);
    expect(html).toContain('data-kodee="sosteniendo"');
    expect(html).not.toContain("animate-bounce");
  });

  it("escribiendo: la pose «dibujando» y tres puntos que solo se mueven sin «reducir movimiento»", () => {
    const html = renderToStaticMarkup(<KodeeEscribe escribiendo />);
    expect(html).toContain('data-kodee="dibujando"');
    expect(html.match(/motion-safe:animate-bounce/g)).toHaveLength(3);
  });

  it("es decorativo: no se lee ni se anuncia nada", () => {
    for (const escribiendo of [false, true]) {
      // React 19 puts a <link rel="preload"> for the image first: the component starts after it.
      const html = renderToStaticMarkup(<KodeeEscribe escribiendo={escribiendo} />).replace(/^(<link[^>]*>)+/, "");
      expect(html.startsWith('<span aria-hidden="true"')).toBe(true);
      expect(html).not.toMatch(/aria-live|role=/);
    }
  });

  it("se apaga a ~1 s sin escribir", () => {
    expect(PAUSA_ESCRITURA_MS).toBe(1000);
  });
});
