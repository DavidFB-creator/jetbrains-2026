/**
 * The class «in motion» in the demo (#223). After the simulated class and the families,
 * demo:preparar leaves:
 *
 * - 3 answers to «¿Cómo te ha ido?» (#218), one «Perdido»: Marta Soler, stuck in «Las oes del cocodrilo».
 *   Since #237 each one goes after an exercise that student has solved (the first one in the map);
 * - 1 raised hand (#219): Elena Rubio, one of those «Atascados sin pedir ayuda»;
 * - 1 entry in the class diary (#216), with the whiteboard of scripts/demo-pizarra.png.
 *
 * Everything goes through the API, like the seed: the same routes the app uses. A raised hand
 * goes down by itself after 30 minutes, so prepare the demo shortly before (docs/demo.md).
 */
import { DIARIO_DEMO } from "../lib/diario/demo";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const MOODS = [
  { name: "Marta Soler", mood: "perdido", note: "Me ha salido, pero no sé muy bien por qué" },
  { name: "Gael García", mood: "bien", note: null },
  { name: "Lucía Martín", mood: "genial", note: "¡Ya entiendo el range!" },
] as const;
export const HAND_STUDENT = "Elena Rubio";
// The same sentence lib/diario recognises to show it in the viewer's language (#357).
export const DIARY_TEXT = DIARIO_DEMO;
export const DIARY_IMAGE = fileURLToPath(new URL("./demo-pizarra.png", import.meta.url));

export type LiveClassResult = {
  moods: Record<string, number>;
  answered: number;
  hands: string[];
  diary: { entries: number; text: string | null };
};

/** What to print, and whether it is all there. */
export function liveClassSummary(r: LiveClassResult): { lines: string[]; ok: boolean } {
  const moodsOk = r.answered === MOODS.length && r.moods.perdido >= 1;
  const handOk = r.hands.length === 1 && r.hands[0] === HAND_STUDENT;
  const diaryOk = r.diary.entries >= 1 && r.diary.text === DIARY_TEXT;
  const counted = Object.entries(r.moods)
    .filter(([, n]) => n > 0)
    .map(([mood, n]) => `${n} ${mood}`)
    .join(", ");
  return {
    ok: moodsOk && handOk && diaryOk,
    lines: [
      `${moodsOk ? "✅" : "❌"} ¿Cómo os ha ido?: ${r.answered} ${r.answered === 1 ? "respuesta" : "respuestas"} (${counted || "ninguna"})`,
      `${handOk ? "✅" : "❌"} Manos levantadas: ${r.hands.length ? r.hands.join(", ") : "ninguna"} (baja sola a los 30 min)`,
      `${diaryOk ? "✅" : "❌"} Diario de clase: ${r.diary.entries} ${r.diary.entries === 1 ? "entrada" : "entradas"}, la última con la pizarra de range(5)`,
    ],
  };
}

/** Leaves moods, a raised hand and a diary entry in the running demo. Throws an Error with the step that failed. */
export async function prepareLiveClass(base: string, teacher: Record<string, string>, image = readFileSync(DIARY_IMAGE)): Promise<LiveClassResult> {
  const json = { "content-type": "application/json" };
  async function call(what: string, url: string, init: RequestInit = {}): Promise<Response> {
    const res = await fetch(`${base}${url}`, init);
    if (!res.ok) throw new Error(`${what}: ${url} respondió ${res.status} ${await res.text().catch(() => "")}`.trim());
    return res;
  }

  const { students, cells } = (await (await call("Alumnos", "/api/clase/mapa", { headers: teacher })).json()) as {
    students: { id: string; name: string }[];
    cells: { studentId: string; exerciseId: string; state: string }[];
  };
  const idOf = (name: string) => {
    const student = students.find((s) => s.name === name);
    if (!student) throw new Error(`No encuentro a ${name} en la clase: ¿ha terminado el seed?`);
    return student.id;
  };
  const asStudent = (name: string) => ({ ...json, cookie: `studentId=${idOf(name)}` });

  for (const m of MOODS) {
    // #237: the answer goes after an exercise they have solved.
    const solved = cells.find((c) => c.studentId === idOf(m.name) && c.state === "solved");
    if (!solved) throw new Error(`${m.name} no ha resuelto ningún ejercicio: no puede contestar «¿Cómo te ha ido?»`);
    await call(`Ánimo de ${m.name}`, "/api/animo", {
      method: "POST",
      headers: asStudent(m.name),
      body: JSON.stringify({ exerciseId: solved.exerciseId, mood: m.mood, note: m.note }),
    });
  }
  await call(`Mano de ${HAND_STUDENT}`, "/api/mano", { method: "POST", headers: asStudent(HAND_STUDENT), body: JSON.stringify({ raised: true }) });
  await call("Entrada del diario", "/api/clase/diario", {
    method: "POST",
    headers: { ...teacher, ...json },
    body: JSON.stringify({ text: DIARY_TEXT, image: `data:image/png;base64,${image.toString("base64")}` }),
  });

  // Read back what the teacher will see.
  const mood = (await (await call("Ánimo de la clase", "/api/clase/animo", { headers: teacher })).json()) as {
    resumen: Record<string, number>;
    alumnos: unknown[];
  };
  const { hands } = (await (await call("Manos", "/api/clase/manos", { headers: teacher })).json()) as { hands: { name: string }[] };
  const { entries } = (await (await call("Diario", "/api/clase/diario", { headers: teacher })).json()) as { entries: { text: string }[] };
  return {
    moods: mood.resumen,
    answered: mood.alumnos.length,
    hands: hands.map((h) => h.name),
    diary: { entries: entries.length, text: entries[0]?.text ?? null },
  };
}
