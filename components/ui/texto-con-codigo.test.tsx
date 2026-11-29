import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { sinCodigo, TextoConCodigo, trozos } from "./texto-con-codigo";

const html = (texto: string) => renderToStaticMarkup(<p>{TextoConCodigo({ children: texto })}</p>);
const codigos = (h: string) => [...h.matchAll(/<code[^>]*>(.*?)<\/code>/g)].map((m) => m[1]);

describe("TextoConCodigo (#311)", () => {
  it("`a` → <code>a</code>, y el resto como texto", () => {
    const h = html("Usa `a` y `b == 3` aquí");
    expect(codigos(h)).toEqual(["a", "b == 3"]);
    expect(h).toMatch(/^<p>Usa <code[^>]*>a<\/code> y <code[^>]*>b == 3<\/code> aquí<\/p>$/);
  });

  it("el HTML del texto se escapa, también dentro del código", () => {
    const h = html('<b>hola</b> `<script>alert(1)</script>` <a href="x">y</a>');
    expect(h).not.toContain("<script>");
    expect(h).not.toContain("<b>");
    expect(h).not.toMatch(/<a\s/);
    expect(h).toContain("&lt;b&gt;hola&lt;/b&gt;");
    expect(codigos(h)).toEqual(["&lt;script&gt;alert(1)&lt;/script&gt;"]);
  });

  it("sin comillas invertidas, el texto tal cual; una sola o un par vacío no hacen código", () => {
    expect(trozos("Nada de código")).toEqual([{ codigo: false, texto: "Nada de código" }]);
    expect(trozos("Un ` suelto")).toEqual([{ codigo: false, texto: "Un ` suelto" }]);
    expect(trozos("Vacío `` y `x`")).toEqual([
      { codigo: false, texto: "Vacío `` y " },
      { codigo: true, texto: "x" },
    ]);
    expect(trozos("`x` al principio y al final `y`")).toEqual([
      { codigo: true, texto: "x" },
      { codigo: false, texto: " al principio y al final " },
      { codigo: true, texto: "y" },
    ]);
  });

  it("sinCodigo quita las comillas para lo que no se pinta (aria-live, títulos, copiar)", () => {
    expect(sinCodigo("Cree que `range(n)` incluye `n`")).toBe("Cree que range(n) incluye n");
    expect(sinCodigo("Un ` suelto")).toBe("Un ` suelto");
  });
});
