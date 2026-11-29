// «¿Cómo os ha ido?» (#218): pure part, no database. lib/db/schema.ts imports MOOD_IDS from
// here with a relative path (drizzle-kit loads it too), so this file imports nothing.
// It is for the teacher to know whom to go to, not to score: no averages, no comparisons.

/** The 6 options, in the order the student sees them. */
export const MOOD_IDS = ["genial", "bien", "normal", "perdido", "frustrado", "cansado"] as const;
export type MoodId = (typeof MOOD_IDS)[number];

/** Each option's label and its Kodee pose (components/ui/kodee.tsx): the 6 on one scale and framing (#244). */
export const MOODS: Record<MoodId, { label: string; pose: `animo-${MoodId}` }> = {
  genial: { label: "Genial", pose: "animo-genial" },
  bien: { label: "Bien", pose: "animo-bien" },
  normal: { label: "Normal", pose: "animo-normal" },
  perdido: { label: "Perdido", pose: "animo-perdido" },
  frustrado: { label: "Frustrado", pose: "animo-frustrado" },
  cansado: { label: "Cansado", pose: "animo-cansado" },
};

/** The optional sentence: at most this many characters. */
export const MOOD_NOTE_MAX = 140;
/** The teacher sees the answers of this last stretch of time. */
export const MOOD_WINDOW_MS = 2 * 60 * 60_000;

export type MoodCheckin = { id: number; studentId: string; mood: MoodId; note: string | null; createdAt: Date };

/** Answering needs a solved exercise (#237). */
export const SOLVE_FIRST = "Primero resuelve el ejercicio.";
export type ClassMoodStudent = { id: string; name: string; mood: MoodId; note: string | null; createdAt: Date };
export type ClassMood = { resumen: Record<MoodId, number>; alumnos: ClassMoodStudent[] };

/** «Perdido» and «Frustrado» first: they are who the teacher may want to go to first. */
const LIST_ORDER: readonly MoodId[] = ["perdido", "frustrado", "cansado", "normal", "bien", "genial"];

/**
 * The class mood: each student's latest answer in the last 2 hours. `resumen` counts people
 * (one answer each) and always has the 6 options, at 0 if nobody chose it. `alumnos` goes in the
 * order of LIST_ORDER and then by name.
 */
export function buildClassMood(input: {
  checkins: readonly MoodCheckin[];
  students: readonly { id: string; name: string }[];
  now: Date;
}): ClassMood {
  const since = input.now.getTime() - MOOD_WINDOW_MS;
  const nameOf = new Map(input.students.map((s) => [s.id, s.name]));
  const latest = new Map<string, MoodCheckin>();
  for (const c of input.checkins) {
    if (c.createdAt.getTime() < since || !nameOf.has(c.studentId)) continue;
    const previous = latest.get(c.studentId);
    if (!previous || c.createdAt.getTime() > previous.createdAt.getTime() || (c.createdAt.getTime() === previous.createdAt.getTime() && c.id > previous.id)) {
      latest.set(c.studentId, c);
    }
  }
  const resumen = Object.fromEntries(MOOD_IDS.map((m) => [m, 0])) as Record<MoodId, number>;
  const alumnos = [...latest.values()].map((c) => {
    resumen[c.mood]++;
    return { id: c.studentId, name: nameOf.get(c.studentId)!, mood: c.mood, note: c.note, createdAt: c.createdAt };
  });
  alumnos.sort((a, b) => LIST_ORDER.indexOf(a.mood) - LIST_ORDER.indexOf(b.mood) || a.name.localeCompare(b.name, "es"));
  return { resumen, alumnos };
}

/** The projected view: only the counts. Never who said what. */
export function projectableMood(mood: Pick<ClassMood, "resumen">): { resumen: Record<MoodId, number> } {
  return { resumen: { ...mood.resumen } };
}
