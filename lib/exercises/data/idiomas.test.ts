import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { revealsSolution } from "@/lib/ai/tutor-filtro";
import { BANCO_DIR, getBanco } from "../banco";
import { EXERCISES_DIR, getExercise, getExercises, getMisconceptions, IDIOMAS } from "../index";

// #276: every text a student, a teacher or a family reads is in Catalan, Spanish and English.
// Code, `solution` and `expectedOutput` are never translated.
const TEXTOS_EJERCICIO = ["title", "statement", "entendidoFamilia"] as const;
const TEXTOS_ERROR = ["name", "description", "example", "temaFamilia", "consejoFamilia"] as const;
const SIN_TRADUCIR = ["id", "type", "targetMisconception", "code", "solution", "expectedOutput"] as const;

const leer = (dir: string, file: string) => JSON.parse(readFileSync(path.join(dir, file), "utf8")) as Record<string, unknown>;
const archivos = (dir: string) => readdirSync(dir).filter((f) => f.endsWith(".json") && f !== "errores.json");

/** What is missing for `value` to be a text in the three languages, or null if nothing. */
function faltaIdioma(value: unknown): string | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return "no es { ca, es, en }";
  const textos = value as Record<string, unknown>;
  const faltan = IDIOMAS.filter((idioma) => typeof textos[idioma] !== "string" || !(textos[idioma] as string).trim());
  return faltan.length > 0 ? `falta ${faltan.join(", ")}` : null;
}

describe("contenido en català, castellano e inglés (#276)", () => {
  for (const [nombre, dir] of [
    ["clase", EXERCISES_DIR],
    ["banco", BANCO_DIR],
  ] as const) {
    it(`a ningún ejercicio del ${nombre} le falta un idioma en sus textos ni en sus 3 pistas`, () => {
      const problemas: string[] = [];
      for (const file of archivos(dir)) {
        const ejercicio = leer(dir, file);
        for (const campo of TEXTOS_EJERCICIO) {
          const falta = faltaIdioma(ejercicio[campo]);
          if (falta) problemas.push(`${file} · ${campo}: ${falta}`);
        }
        (ejercicio.hints as unknown[]).forEach((pista, i) => {
          const falta = faltaIdioma(pista);
          if (falta) problemas.push(`${file} · pista ${i + 1}: ${falta}`);
        });
        for (const campo of SIN_TRADUCIR) {
          if (campo in ejercicio && typeof ejercicio[campo] !== "string") problemas.push(`${file} · ${campo} no se traduce`);
        }
      }
      expect(problemas).toEqual([]);
    });
  }

  it("a ningún error típico de errores.json le falta un idioma", () => {
    const errores = JSON.parse(readFileSync(path.join(EXERCISES_DIR, "errores.json"), "utf8")) as Record<string, unknown>[];
    const problemas = errores.flatMap((error) =>
      TEXTOS_ERROR.map((campo) => [campo, faltaIdioma(error[campo])] as const)
        .filter(([, falta]) => falta)
        .map(([campo, falta]) => `${error.id} · ${campo}: ${falta}`),
    );
    expect(problemas).toEqual([]);
  });

  it("en cada idioma, el mismo ejercicio cambia sus textos pero no su código ni su salida", async () => {
    const es = await getExercises("es");
    for (const idioma of ["ca", "en"] as const) {
      (await getExercises(idioma)).forEach((ejercicio, i) => {
        const original = es[i];
        expect(ejercicio.id).toBe(original.id);
        expect(ejercicio.code).toBe(original.code);
        expect(ejercicio.expectedOutput).toBe(original.expectedOutput);
        expect(ejercicio.title, `${ejercicio.id} en ${idioma}`).not.toBe(original.title);
      });
    }
    // Spanish by default: the app reads the same as before #276 until #265 picks the language.
    expect(await getExercises()).toEqual(es);
    expect((await getExercise("contar-hasta-5"))?.title).toBe("La escalera de bloques");
    expect((await getExercise("contar-hasta-5", "ca"))?.title).toBe("L'escala de blocs");
    expect((await getExercise("contar-hasta-5", "en"))?.title).toBe("The block staircase");
    expect((await getMisconceptions("en")).find((m) => m.id === "assign_vs_compare")?.name).toBe("Mixes up `=` and `==`");
  });

  it("en ningún idioma una pista da la solución (el filtro del Tutor)", async () => {
    for (const idioma of IDIOMAS) {
      for (const ejercicio of [...(await getExercises(idioma)), ...(await getBanco(idioma))]) {
        ejercicio.hints.forEach((pista, i) => {
          expect(revealsSolution(pista, ejercicio), `${ejercicio.id} (${idioma}), pista ${i + 1}: ${pista}`).toBe(false);
        });
      }
    }
  });
});
