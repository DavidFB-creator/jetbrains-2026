import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ProveedorIdioma } from "@/lib/i18n/cliente";
import { DICCIONARIOS } from "@/lib/i18n/traducir";
import { SelectorIdioma } from "./selector-idioma";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));

describe("selector «CA · ES · EN» (#265)", () => {
  it("tres botones con el nombre de cada idioma en su idioma, y pulsado el actual", () => {
    const html = renderToStaticMarkup(
      <ProveedorIdioma idioma="es" diccionario={DICCIONARIOS.es}>
        <SelectorIdioma />
      </ProveedorIdioma>,
    );
    expect(html).toContain('role="group" aria-label="Idioma"');
    for (const [codigo, nombre, lang] of [
      ["CA", "Català", "ca"],
      ["ES", "Castellano", "es"],
      ["EN", "English", "en-GB"],
    ]) {
      expect(html).toMatch(new RegExp(`<button type="button" lang="${lang}" aria-label="${nombre}" aria-pressed="${codigo === "ES"}"[^>]*>${codigo}</button>`));
    }
  });

  it("en inglés, el grupo se llama «Language»; sin proveedor, catalán", () => {
    const en = renderToStaticMarkup(
      <ProveedorIdioma idioma="en" diccionario={DICCIONARIOS.en}>
        <SelectorIdioma />
      </ProveedorIdioma>,
    );
    expect(en).toContain('aria-label="Language"');
    expect(en).toMatch(/aria-pressed="true"[^>]*>EN</);
    expect(renderToStaticMarkup(<SelectorIdioma />)).toMatch(/aria-pressed="true"[^>]*>CA</);
  });
});
