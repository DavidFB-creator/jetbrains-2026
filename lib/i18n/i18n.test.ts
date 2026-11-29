import { beforeEach, describe, expect, it, vi } from "vitest";
import { idiomaDeCookies, IDIOMA_POR_DEFECTO } from "./idiomas";
import { DICCIONARIOS, tDe, traducir } from "./traducir";

const cookie = { valor: undefined as string | undefined, sinPeticion: false };
vi.mock("next/headers", () => ({
  cookies: async () => {
    if (cookie.sinPeticion) throw new Error("`cookies` was called outside a request scope");
    return { get: (nombre: string) => (nombre === "idioma" && cookie.valor ? { value: cookie.valor } : undefined) };
  },
}));

describe("idioma y t() (#265)", () => {
  beforeEach(() => {
    cookie.valor = undefined;
    cookie.sinPeticion = false;
  });

  it("sin cookie, catalán, aunque el navegador diga otra cosa; con ella, el de la cookie", () => {
    expect(IDIOMA_POR_DEFECTO).toBe("ca");
    expect(idiomaDeCookies(null)).toBe("ca");
    expect(idiomaDeCookies("other=1")).toBe("ca");
    expect(idiomaDeCookies("a=1; idioma=es; b=2")).toBe("es");
    expect(idiomaDeCookies("idioma=en")).toBe("en");
    expect(idiomaDeCookies("idioma=fr")).toBe("ca"); // an unknown one: the default
  });

  it("plurales (#307): {n|uno|varios} elige la forma por el número y # es el número", () => {
    const dic = { prueba: { intentos: "fa {min|# minut|# minuts}, amb {n} intents" } } as unknown as Parameters<typeof traducir>[0];
    const t = (min: number) => traducir(dic, "prueba.intentos" as Parameters<typeof traducir>[1], { min, n: 3 });
    expect(t(1)).toBe("fa 1 minut, amb 3 intents");
    expect(t(0)).toBe("fa 0 minuts, amb 3 intents");
    expect(t(14)).toBe("fa 14 minuts, amb 3 intents");
    // Without the value, the mark stays (as with {nombre}): it shows what is missing.
    expect(traducir(dic, "prueba.intentos" as Parameters<typeof traducir>[1], { n: 3 })).toBe("fa {min|# minut|# minuts}, amb 3 intents");
  });

  it("t() pone los valores de los {marcadores}", () => {
    expect(tDe("ca")("portada.alumno.seguir", { nombre: "Laura" })).toBe("Continua com a Laura");
    expect(tDe("es")("portada.alumno.seguir", { nombre: "Laura" })).toBe("Seguir como Laura");
    expect(tDe("en")("errores.demasiadosIntentos", { segundos: 30 })).toBe("Too many tries with a wrong code. Wait 30 seconds and try again.");
  });

  it("una clave que no existe se ve tal cual (y el test de claves impide que pase)", () => {
    // @ts-expect-error «portada.nada» is not a key.
    expect(traducir(DICCIONARIOS.es, "portada.nada")).toBe("portada.nada");
  });

  it("el contenido (#273): en una petición, el idioma de la cookie (catalán sin ella); fuera, castellano", async () => {
    const { idiomaContenido } = await import("./servidor");
    expect(await idiomaContenido()).toBe("ca");
    cookie.valor = "en";
    expect(await idiomaContenido()).toBe("en");
    cookie.sinPeticion = true; // a script or a test: no request
    expect(await idiomaContenido()).toBe("es");
  });

  it("getIdioma() y jsonErrorT() leen la cookie de la petición", async () => {
    const { getIdioma, jsonErrorT } = await import("./servidor");
    expect(await getIdioma()).toBe("ca");
    const sin = await jsonErrorT("errores.faltaFamilia", 401);
    expect(sin.status).toBe(401);
    expect(await sin.json()).toEqual({ error: "Necessiteu el codi de la família. Poseu-lo a /familia/entrar." });
    cookie.valor = "en";
    expect(await getIdioma()).toBe("en");
    const res = await jsonErrorT("errores.demasiadosIntentos", 429, { variables: { segundos: 5 }, headers: { "retry-after": "5" } });
    expect(res.headers.get("retry-after")).toBe("5");
    expect(await res.json()).toEqual({ error: "Too many tries with a wrong code. Wait 5 seconds and try again." });
  });
});
