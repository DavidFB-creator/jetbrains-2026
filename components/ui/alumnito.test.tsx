import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Apariencia } from "@/lib/alumnitos/apariencia";
import { CAPAS, COLORES } from "@/lib/alumnitos/catalogo";
import { KODEE_PARTES } from "@/lib/alumnitos/kodee-de-pie";
import { Alumnito, PlantillaAnclas } from "./alumnito";

const base: Apariencia = { color: "verde", sombrero: null, cuello: null, zapatos: null, mano: null };

describe("<Alumnito>: el Kodee de cada alumno (#214)", () => {
  it("decorativo por defecto: aria-hidden, sin rol ni etiqueta", () => {
    const html = renderToStaticMarkup(<Alumnito apariencia={base} />);
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain("role=");
    expect(html).toContain('width="96"');
  });

  it("con etiqueta: role=img y su descripción, o el texto que se le pase", () => {
    const auto = renderToStaticMarkup(<Alumnito apariencia={base} etiqueta size="lg" />);
    expect(auto).toContain('role="img"');
    expect(auto).toContain('aria-label="Kodee verde"');
    expect(auto).not.toContain("aria-hidden");
    expect(renderToStaticMarkup(<Alumnito apariencia={base} etiqueta="El Kodee de Ana" />)).toContain('aria-label="El Kodee de Ana"');
  });

  it("dibuja los trazados oficiales tal cual: solo cambia el morado del cuerpo; visor negro y ojos y boca blancos", () => {
    for (const c of COLORES) {
      const html = renderToStaticMarkup(<Alumnito apariencia={{ ...base, color: c.id }} size="sm" />);
      const paths = [...html.matchAll(/<path d="([^"]+)" fill="([^"]+)"/g)].map((m) => [m[1], m[2]]);
      expect(paths.map(([d]) => d)).toEqual(KODEE_PARTES.map((p) => p.d));
      const relleno = { cuerpo: c.cuerpo, visor: "#000000", blanco: "#FFFFFF" };
      expect(paths.map(([, fill]) => fill)).toEqual(KODEE_PARTES.map((p) => relleno[p.tinta]));
      expect([...html.matchAll(/data-capa="([a-z]+)"/g)].map((m) => m[1])).toEqual([...CAPAS]);
    }
  });

  it("sin disfraces, nada más: ni imágenes de fuera ni texto", () => {
    expect(renderToStaticMarkup(<Alumnito apariencia={base} />)).not.toMatch(/<image|<img|<text|https?:/);
  });

  it("public/alumnitos/plantilla-anclas.svg está al día con el Kodee y las anclas", async () => {
    // One line, with no line breaks: git can't turn them into CRLF on Windows and break the comparison.
    const svg = `<?xml version="1.0" encoding="UTF-8"?>${renderToStaticMarkup(<PlantillaAnclas />)}`;
    await expect(svg).toMatchFileSnapshot("../../public/alumnitos/plantilla-anclas.svg");
  });
});
