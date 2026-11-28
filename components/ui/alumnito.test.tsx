import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Apariencia } from "@/lib/alumnitos/apariencia";
import { ANTENAS, CAPAS, COLORES, OJOS } from "@/lib/alumnitos/catalogo";
import { Alumnito, PlantillaAnclas } from "./alumnito";

const base: Apariencia = { color: "verde", ojos: "redondos", antena: "radar", sombrero: null, traje: null, zapatos: null };

describe("<Alumnito> (#214)", () => {
  it("decorativo por defecto: aria-hidden, sin rol ni etiqueta", () => {
    const html = renderToStaticMarkup(<Alumnito apariencia={base} />);
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain("role=");
    expect(html).toContain('width="96"');
  });

  it("con etiqueta: role=img y su descripción, o el texto que se le pase", () => {
    const auto = renderToStaticMarkup(<Alumnito apariencia={base} etiqueta size="lg" />);
    expect(auto).toContain('role="img"');
    expect(auto).toContain('aria-label="Alumnito verde"');
    expect(auto).not.toContain("aria-hidden");
    expect(renderToStaticMarkup(<Alumnito apariencia={base} etiqueta="El alumnito de Ana" />)).toContain('aria-label="El alumnito de Ana"');
  });

  it("las 8 × 4 × 3 combinaciones se dibujan, con su color y las capas en orden", () => {
    let total = 0;
    for (const c of COLORES) for (const o of OJOS) for (const a of ANTENAS) {
      const html = renderToStaticMarkup(<Alumnito apariencia={{ ...base, color: c.id, ojos: o.id, antena: a.id }} size="sm" />);
      expect(html).toContain(c.cuerpo);
      const orden = [...html.matchAll(/data-capa="([a-z]+)"/g)].map((m) => m[1]);
      expect(orden).toEqual([...CAPAS]);
      total++;
    }
    expect(total).toBe(96);
  });

  it("dibujado con código: ni imágenes de fuera ni texto (hasta que haya disfraces)", () => {
    const html = renderToStaticMarkup(<Alumnito apariencia={base} />);
    expect(html).not.toMatch(/<image|<img|<text|https?:/);
  });

  it("public/alumnitos/plantilla-anclas.svg está al día con el dibujo y las anclas", async () => {
    // One line, with no line breaks: git can't turn them into CRLF on Windows and break the comparison.
    const svg = `<?xml version="1.0" encoding="UTF-8"?>${renderToStaticMarkup(<PlantillaAnclas />)}`;
    await expect(svg).toMatchFileSnapshot("../../public/alumnitos/plantilla-anclas.svg");
  });
});
