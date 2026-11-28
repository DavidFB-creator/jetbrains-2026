import { describe, expect, it } from "vitest";
import { MISCONCEPTION_IDS } from "@/lib/types";
import { getExercises, getMisconceptions } from "../index";

// The texts for the families (#200) are seen at home, maybe with the student beside them: none
// may give the solution, the corrected line, the name of a typical error or the diagnosis.
describe("textos para las familias (#200)", () => {
  async function textosDeFamilia() {
    const [exercises, misconceptions] = await Promise.all([getExercises(), getMisconceptions()]);
    return [
      ...misconceptions.flatMap((m) => [
        { donde: `${m.id}.temaFamilia`, texto: m.temaFamilia },
        { donde: `${m.id}.consejoFamilia`, texto: m.consejoFamilia },
      ]),
      ...exercises.map((e) => ({ donde: `${e.id}.entendidoFamilia`, texto: e.entendidoFamilia })),
    ];
  }
  const normal = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/\s+/g, " ");

  it("todos los errores y todos los ejercicios tienen sus textos", async () => {
    for (const { donde, texto } of await textosDeFamilia()) expect(texto?.trim(), donde).toBeTruthy();
  });

  it("ninguno contiene la solución ni la línea corregida de un ejercicio", async () => {
    const exercises = await getExercises();
    const prohibido = exercises.flatMap((e) => {
      if (e.type !== "fix") return [];
      const buggy = new Set(e.code.split("\n").map((l) => l.trim()));
      return [e.solution.trim(), ...e.solution.split("\n").map((l) => l.trim()).filter((l) => l && !buggy.has(l))];
    });
    expect(prohibido.length).toBeGreaterThan(0);
    for (const { donde, texto } of await textosDeFamilia()) {
      for (const linea of prohibido) expect(normal(texto ?? ""), donde).not.toContain(normal(linea));
    }
  });

  it("ninguno nombra un error típico: ni su id, ni su nombre, ni su descripción (la frase del diagnóstico)", async () => {
    const misconceptions = await getMisconceptions();
    for (const { donde, texto } of await textosDeFamilia()) {
      const t = normal(texto ?? "");
      for (const id of MISCONCEPTION_IDS) expect(t, donde).not.toContain(normal(id));
      for (const m of misconceptions) {
        expect(t, donde).not.toContain(normal(m.name));
        expect(t, donde).not.toContain(normal(m.description));
      }
      expect(t, donde).not.toContain("cree que");
    }
  });

  it("ninguno lleva código: ni signos como = o paréntesis, ni la salida de un ejercicio de predecir", async () => {
    const exercises = await getExercises();
    const salidas = exercises.filter((e) => e.type === "predict").map((e) => normal(e.expectedOutput.trim().split("\n").join(", ")));
    for (const { donde, texto } of await textosDeFamilia()) {
      expect(texto, donde).not.toMatch(/[=()[\]{}`]/);
      for (const salida of salidas) expect(normal(texto ?? ""), donde).not.toContain(salida);
    }
  });
});
