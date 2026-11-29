import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { describirApariencia, type Apariencia } from "@/lib/alumnitos/apariencia";
import { MiAlumnito } from "./mi-alumnito";
import { ProveedorIdioma } from "@/lib/i18n/cliente";
import { es } from "@/lib/i18n/es";

// These tests read the Spanish texts: the components get them from the language provider (#272).
const enCastellano = (node: ReactNode) =>
  renderToStaticMarkup(
    <ProveedorIdioma idioma="es" diccionario={es}>
      {node}
    </ProveedorIdioma>,
  );

const ROJO: Apariencia = { color: "rojo", sombrero: "gorro-lana", cuello: "pajarita", zapatos: "zapatos-claque", mano: "globo" };

describe("vestidor «Mi alumnito» (#257)", () => {
  const html = enCastellano(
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

describe("disfraz secreto de capibara en el vestidor (#259)", () => {
  const vestidor = (secreto: boolean) =>
    enCastellano(
      <MiAlumnito inicial={ROJO} elegido secreto={secreto}>
        <span />
      </MiAlumnito>,
    );

  it("María tiene un grupo «Secreto» al final, con el color, la capucha y la mandarina", () => {
    const html = vestidor(true);
    expect(html).toContain("Secreto</legend>");
    for (const nombre of ["Color capibara", "Capucha de capibara", "Una mandarina"]) expect(html).toContain(nombre);
    // The last group of the panel: after its <legend> there is no other one.
    expect(html.slice(html.lastIndexOf("<legend"))).toMatch(/^<legend[^>]*><span aria-hidden="true">🐾 <\/span>Secreto<\/legend>/);
  });

  it("a los demás no les sale nada, ni pistas de que exista", () => {
    const html = vestidor(false).toLowerCase();
    for (const pista of ["secreto", "capibara", "mandarina", "🐾"]) expect(html).not.toContain(pista);
  });

  it("el aviso «¡Has encontrado un disfraz secreto!» sale una sola vez", async () => {
    const guardado = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => guardado.set(k, v) });
    vi.resetModules();
    const primera = (await import("./mi-alumnito")).primeraVezSecreto;
    expect(primera()).toBe(true);
    expect(primera()).toBe(false);
    vi.resetModules(); // otra visita, en el mismo navegador
    expect((await import("./mi-alumnito")).primeraVezSecreto()).toBe(false);
    vi.unstubAllGlobals();
  });
});
