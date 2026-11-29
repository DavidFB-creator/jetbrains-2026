import { describe, expect, it } from "vitest";
import { IDIOMAS } from "./idiomas";
import { DICCIONARIOS } from "./traducir";

/** Every text of a dictionary, by its dotted key. */
function hojas(nodo: unknown, prefijo = ""): Map<string, string> {
  const out = new Map<string, string>();
  for (const [k, v] of Object.entries(nodo as Record<string, unknown>)) {
    if (typeof v === "string") out.set(prefijo + k, v);
    else for (const [kk, vv] of hojas(v, `${prefijo}${k}.`)) out.set(kk, vv);
  }
  return out;
}
const textos = Object.fromEntries(IDIOMAS.map((i) => [i, hojas(DICCIONARIOS[i])])) as Record<(typeof IDIOMAS)[number], Map<string, string>>;
// `{nombre}` and the plurals `{n|uno|varios}` (#307): the same names in the three languages.
const marcas = (texto: string) => [...new Set([...texto.matchAll(/\{(\w+)(?:\|[^{}]*)?\}/g)].map((m) => m[1]))].sort();

describe("diccionarios (#265)", () => {
  it("los tres tienen exactamente las mismas claves: falla si falta una en algún idioma", () => {
    const referencia = [...textos.ca.keys()].sort();
    expect(referencia.length).toBeGreaterThan(30);
    for (const idioma of IDIOMAS) {
      const claves = [...textos[idioma].keys()].sort();
      expect(referencia.filter((k) => !textos[idioma].has(k)), `faltan en ${idioma}`).toEqual([]);
      expect(claves.filter((k) => !textos.ca.has(k)), `sobran en ${idioma}`).toEqual([]);
    }
  });

  it("ningún texto vacío, y los mismos {marcadores} en los tres", () => {
    for (const [clave, texto] of textos.ca) {
      for (const idioma of IDIOMAS) {
        const otro = textos[idioma].get(clave)!;
        expect(otro.trim(), `${idioma}: ${clave} vacío`).not.toBe("");
        expect(marcas(otro), `${idioma}: ${clave}`).toEqual(marcas(texto));
      }
    }
  });

  it("castellano: las preguntas y exclamaciones abren con ¿ y ¡", () => {
    for (const [clave, texto] of textos.es) {
      if (texto.includes("?")) expect(texto, clave).toContain("¿");
      if (texto.includes("!")) expect(texto, clave).toContain("¡");
    }
  });

  it("català: sense els diacrítics que va treure l'ortografia del 2016", () => {
    // Els que van perdre l'accent el 2016 («pèl», «sòl», «ús», «és»… el conserven).
    const antics = /(?<!\p{L})(sóc|dóna|dónes|dónen|ós|óssos|véns|vénen|néts|móra|bóta|bótes|cóc|cóm|féu|fóra|séc|séu|sèu|pòl|vés)(?!\p{L})/iu;
    for (const [clave, texto] of textos.ca) expect(antics.test(texto), `${clave}: «${texto}»`).toBe(false);
  });

  it("English: British spelling, the one taught in Spanish schools", () => {
    const americano = /\b(color|colors|behavior|center|favorite|organize|organized|practicing|learned)\b/i;
    for (const [clave, texto] of textos.en) expect(americano.test(texto), `${clave}: «${texto}»`).toBe(false);
  });
});
