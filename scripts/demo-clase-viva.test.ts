import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { leerImagen, MAX_TEXT } from "../lib/diario/diario";
import { MOOD_IDS, MOOD_NOTE_MAX } from "../lib/clase/animo";
import { ATASCADOS, GUION, NAMES } from "../lib/seed/plan";
import { DIARY_IMAGE, DIARY_TEXT, HAND_STUDENT, liveClassSummary, MOODS } from "./demo-clase-viva";

/** Everyone the seed creates: the random ones, Hugo (the script) and the fixed stuck ones. */
const SEEDED: string[] = [...NAMES, GUION.name, ...ATASCADOS.map((a) => a.name)];

const full = {
  moods: { genial: 1, bien: 1, normal: 0, perdido: 1, frustrado: 0, cansado: 0 },
  answered: 3,
  hands: [HAND_STUDENT],
  diary: { entries: 1, text: DIARY_TEXT },
};

describe("ánimo, manos y diario en la demo (#223)", () => {
  it("lo que se siembra es válido: alumnos del seed, opciones de la lista, frases y diario dentro de sus límites", () => {
    for (const m of MOODS) {
      expect(SEEDED).toContain(m.name);
      expect(MOOD_IDS).toContain(m.mood);
      expect((m.note ?? "").length).toBeLessThanOrEqual(MOOD_NOTE_MAX);
    }
    expect(MOODS.some((m) => m.mood === "perdido")).toBe(true);
    expect(SEEDED).toContain(HAND_STUDENT);
    expect(DIARY_TEXT.length).toBeLessThanOrEqual(MAX_TEXT);
    expect(existsSync(DIARY_IMAGE)).toBe(true);
    expect(leerImagen(readFileSync(DIARY_IMAGE).toString("base64")).ok).toBe(true);
  });

  it("con todo en su sitio, todo ✅", () => {
    const { ok, lines } = liveClassSummary(full);
    expect(ok).toBe(true);
    expect(lines).toEqual([
      "✅ ¿Cómo os ha ido?: 3 respuestas (1 genial, 1 bien, 1 perdido)",
      "✅ Manos levantadas: Elena Rubio (baja sola a los 30 min)",
      "✅ Diario de clase: 1 entrada, la última con la pizarra de range(5)",
    ]);
  });

  it("si falta algo (la mano ha caducado, otro texto en el diario, ningún «Perdido»), ❌ en esa línea", () => {
    expect(liveClassSummary({ ...full, hands: [] }).lines[1]).toMatch(/^❌ Manos levantadas: ninguna/);
    expect(liveClassSummary({ ...full, diary: { entries: 2, text: "Otra cosa" } }).ok).toBe(false);
    expect(liveClassSummary({ ...full, moods: { ...full.moods, perdido: 0, normal: 1 } }).lines[0]).toMatch(/^❌/);
  });
});
