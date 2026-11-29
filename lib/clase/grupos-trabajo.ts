// «Hacer grupos de trabajo» (#217): pure calculation, no database.
// Each group mixes someone who has already solved an exercise with classmates who are stuck in
// that same exercise with the same idea behind the error. Nobody is labelled «the expert»: the
// members are listed by name, and only the teacher's note says who has solved it.
import type { Misconception, MisconceptionId } from "@/lib/types";
import { GROUP_MIN_CONFIDENCE, type GroupDiagnosis } from "./grupos";
import { tDe } from "@/lib/i18n/traducir";
import type { T } from "@/lib/i18n/tipos";

const ES = tDe("es");

export const WORK_GROUP_MIN = 2;
/** The sizes the teacher can choose (#305), and the one chosen until they change it. */
export const WORK_GROUP_SIZES = [2, 3, 4, 5, 6] as const;
export type WorkGroupSize = (typeof WORK_GROUP_SIZES)[number];
export const DEFAULT_WORK_GROUP_SIZE: WorkGroupSize = 3;

/** A size from outside (the URL, sessionStorage): one of WORK_GROUP_SIZES, or the default. */
export function parseWorkGroupSize(raw: unknown): WorkGroupSize {
  const n = typeof raw === "string" && /^\d$/.test(raw) ? Number(raw) : raw;
  return WORK_GROUP_SIZES.find((size) => size === n) ?? DEFAULT_WORK_GROUP_SIZE;
}

export type WorkGroupMember = { id: string; name: string };

export type WorkGroup = {
  /** Listed by name: the order never says who knows it. */
  members: WorkGroupMember[];
  /** The exercise to work on together; null for the groups made at random. */
  exercise: { id: string; title: string } | null;
  /**
   * For the teacher only, never projected nor copied: «Marta ya lo ha resuelto. Elena y Hugo
   * tienen este error: «Cree que range(n) incluye n».». Null for the groups made at random.
   */
  note: string | null;
};

/** Deterministic random numbers for a seed (mulberry32): «Rehacer» asks with a new seed. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "es", { numeric: true });

/** «Ana», «Ana y Bea», «Ana, Bea y Carlos» (in the chosen language, #273; Spanish by default). */
export function listNames(names: readonly string[], t: T = ES): string {
  if (names.length <= 1) return names.join("");
  return t("profesor.trabajo.y", { a: names.slice(0, -1).join(", "), b: names[names.length - 1] });
}

/**
 * Splits `n` people into groups of `size` (#305); if it does not divide exactly, the last group
 * is whoever is left: 23 in 4s → [4, 4, 4, 4, 4, 3]. Never a group of 1: when only one would be
 * left, they join the group before, 21 in 4s → [4, 4, 4, 4, 5]. Fewer than `size` → one group of
 * them all; fewer than 2 → no groups.
 */
export function groupSizes(n: number, size: number = DEFAULT_WORK_GROUP_SIZE): number[] {
  if (n < WORK_GROUP_MIN) return [];
  if (n <= size) return [n];
  const full = Math.floor(n / size);
  const rest = n % size;
  const sizes: number[] = Array(full).fill(size);
  if (rest === 1) sizes[full - 1] += 1;
  else if (rest > 1) sizes.push(rest);
  return sizes;
}

type Need = { diagnosisId: number; studentId: string; exerciseId: string; category: MisconceptionId };
/** While building: who solved it (to write the note and never move them out of their group). */
type Draft = { helper: WorkGroupMember | null; stuck: WorkGroupMember[]; others: WorkGroupMember[]; exercise: WorkGroup["exercise"]; error: string | null };

/**
 * The work groups of the class.
 * - `active`: the current diagnoses not solved after them (`activeDiagnoses` in ./grupos).
 * - `solved`: «studentId exerciseId» pairs the student has solved.
 * Each student's need is their most recent confident diagnosis (not `other`). Students who share
 * an exercise and an error get one or more groups, each with someone who has solved that
 * exercise and has no need of their own. Everyone else (nothing pending, no data, or nobody free
 * who had solved it) goes in groups made at random, without saying why.
 * Groups are of `size` (#305): someone who solved it and `size` − 1 classmates. The last group
 * of each exercise and error, and the last of the random ones, take whoever is left.
 * Every student appears once, and there is never a group of 1 (with 2 students or more).
 */
export function buildWorkGroups(input: {
  students: readonly WorkGroupMember[];
  exercises: readonly { id: string; title: string }[];
  active: readonly GroupDiagnosis[];
  solved: ReadonlySet<string>;
  misconceptions: readonly Misconception[];
  seed: number;
  /** How many in each group (#305): 2–6, 3 by default. */
  size?: number;
  /** The teacher's language for the notes (#273); Spanish by default. */
  t?: T;
}): WorkGroup[] {
  const random = seededRandom(input.seed);
  const size = input.size ?? DEFAULT_WORK_GROUP_SIZE;
  const byId = new Map(input.students.map((s) => [s.id, s]));
  const exerciseOf = new Map(input.exercises.map((e) => [e.id, { id: e.id, title: e.title }]));
  const errorName = new Map(input.misconceptions.map((m) => [m.id, m.name]));

  // One need per student: their latest confident diagnosis with a category of the closed list.
  const needOf = new Map<string, Need>();
  for (const d of input.active) {
    if (d.category === "other" || d.confidence < GROUP_MIN_CONFIDENCE) continue;
    if (!byId.has(d.studentId) || !exerciseOf.has(d.exerciseId)) continue;
    const previous = needOf.get(d.studentId);
    if (!previous || d.id > previous.diagnosisId) {
      needOf.set(d.studentId, { diagnosisId: d.id, studentId: d.studentId, exerciseId: d.exerciseId, category: d.category });
    }
  }

  // Students with the same exercise and the same error, the biggest first (ties at random).
  const buckets = new Map<string, Need[]>();
  for (const need of needOf.values()) {
    const key = `${need.exerciseId} ${need.category}`;
    buckets.set(key, [...(buckets.get(key) ?? []), need]);
  }
  const ordered = shuffle([...buckets.values()], random).sort((a, b) => b.length - a.length);

  const assigned = new Set<string>();
  const drafts: Draft[] = [];
  for (const bucket of ordered) {
    const { exerciseId, category } = bucket[0];
    const helpers = shuffle(
      input.students.filter((s) => !needOf.has(s.id) && !assigned.has(s.id) && input.solved.has(`${s.id} ${exerciseId}`)),
      random,
    );
    const stuck = shuffle(bucket.map((n) => byId.get(n.studentId)!), random);
    // 1 who solved it and `size` − 1 classmates per group; the last one, whoever is left (#305).
    // With few who solved it, whoever does not fit goes to the groups made at random, except a
    // single one left over: they join the last group, never a group of their own.
    const each = size - 1;
    const count = Math.min(helpers.length, Math.ceil(stuck.length / each));
    if (count === 0) continue;
    const left = stuck.length - count * each;
    let next = 0;
    for (let i = 0; i < count; i++) {
      const last = i === count - 1;
      const members = stuck.slice(next, last && left === 1 ? next + each + 1 : next + each);
      next += members.length;
      for (const m of [helpers[i], ...members]) assigned.add(m.id);
      drafts.push({
        helper: helpers[i],
        stuck: members,
        others: [],
        exercise: exerciseOf.get(exerciseId)!,
        error: errorName.get(category) ?? null,
      });
    }
  }

  // Everyone else, at random and without saying why. First, into the groups above that are not
  // full yet (#305: an error with few students leaves room), so that every group is of the chosen
  // size and only the last one takes whoever is left. Their names go in the note as «también».
  const rest = shuffle(input.students.filter((s) => !assigned.has(s.id)), random);
  for (const d of drafts) {
    while (sizeOf(d) < size && rest.length > 0) d.others.push(rest.shift()!);
  }
  let start = 0;
  for (const n of groupSizes(rest.length, size)) {
    drafts.push({ helper: null, stuck: [], others: rest.slice(start, start + n), exercise: null, error: null });
    start += n;
  }
  if (rest.length === 1) placeAlone(rest[0], drafts, size);

  return drafts.map((d) => toGroup(d, input.t ?? ES));
}

const sizeOf = (d: Draft) => (d.helper ? 1 : 0) + d.stuck.length + d.others.length;

/**
 * The only one left (#305): into the smallest group with room, and if every group is full, into
 * the last one, which becomes one bigger. Never a group of 1; a class of 1 has no groups.
 */
function placeAlone(alone: WorkGroupMember, drafts: Draft[], size: number) {
  const room = drafts.filter((d) => sizeOf(d) < size).sort((a, b) => sizeOf(a) - sizeOf(b))[0];
  (room ?? drafts.at(-1))?.others.push(alone);
}

function toGroup(d: Draft, t: T): WorkGroup {
  const members = [...(d.helper ? [d.helper] : []), ...d.stuck, ...d.others].sort(byName);
  if (!d.helper || d.stuck.length === 0) return { members, exercise: d.exercise, note: null };
  const atascados = listNames(d.stuck.map((m) => m.name).sort((a, b) => a.localeCompare(b, "es")), t);
  const uno = d.stuck.length === 1;
  const tiene = d.error
    ? t(uno ? "profesor.trabajo.tieneError" : "profesor.trabajo.tienenError", { atascados, error: d.error })
    : t(uno ? "profesor.trabajo.tieneFallo" : "profesor.trabajo.tienenFallo", { atascados });
  const extra = d.others.length > 0 ? ` ${t("profesor.trabajo.tambien", { nombres: listNames(d.others.map((m) => m.name), t) })}` : "";
  return { members, exercise: d.exercise, note: `${t("profesor.trabajo.yaResuelto", { ayudante: d.helper.name })} ${tiene}${extra}` };
}

/** What can be projected: names (or aliases) and the exercise. Never the note. */
export function projectableGroups(
  groups: readonly WorkGroup[],
  nameOf: (member: WorkGroupMember) => string,
): { members: WorkGroupMember[]; exercise: WorkGroup["exercise"] }[] {
  return groups.map((g) => ({
    // Sorted by the name shown: with aliases, the real order would hint at the real names.
    members: g.members.map((m) => ({ id: m.id, name: nameOf(m) })).sort(byName),
    exercise: g.exercise,
  }));
}

/** «Grupo 1: Ana, Bea y Carlos · Contar hasta 5», one line per group. What «Copiar» copies: never the note. */
export function workGroupsText(groups: readonly { members: { name: string }[]; exercise: { title: string } | null }[], t: T = ES): string {
  return groups
    .map((g, i) => `${t("profesor.trabajo.lineaCopia", { n: i + 1, nombres: listNames(g.members.map((m) => m.name), t) })}${g.exercise ? ` · ${g.exercise.title}` : ""}`)
    .join("\n");
}
