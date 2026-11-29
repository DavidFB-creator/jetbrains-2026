/**
 * Plan of a simulated class (pure, no I/O): who each student is, which typical
 * error they carry and which actions they take, in order, with delays.
 * `clase.ts` turns the plan into calls to the API.
 */

export type SeedAttempt = {
  exerciseId: string;
  answer: string;
  studentMessage: string;
  expectedCategory: string;
};

export type SeedExercise = {
  id: string;
  type: "fix" | "predict" | "parsons";
  code: string;
  solution?: string;
  expectedOutput: string;
};

export type Action =
  | { kind: "attempt"; exerciseId: string; answer: string; passed: boolean; delayMs: number }
  /** `always`: sent even with --tutor 0 (the scripted student's message, the one the demo shows). */
  | { kind: "tutor"; exerciseId: string; message: string; delayMs: number; always?: boolean };

export type StudentPlan = {
  name: string;
  /** `null`: a student who is ahead and solves everything at the first try. */
  misconception: string | null;
  /**
   * Stuck: in every exercise where their error shows up, fails 3 times, gives up and moves on.
   * With 2 such exercises the teacher's panel lists them under «necesita apoyo».
   */
  stuck: boolean;
  /** The scripted student of the demo (`GUION`), always the same. */
  scripted?: boolean;
  /**
   * One of the fixed `ATASCADOS` (#114): stuck in one exercise with answers that are none of the
   * typical errors. "silent" never writes to the Tutor; "asked" writes once.
   */
  stuckAlone?: "silent" | "asked";
  /**
   * The rest leave the first exercise where their error shows up unsolved (1 or 2 wrong
   * tries, not enough to be stuck), so the class ends half-way and the teacher's panel keeps
   * its groups. `seed:clase -- --resolver N` solves them later, during the demo.
   */
  actions: Action[];
};

/** Order in which students go through the exercises (from easiest to hardest). */
export const EXERCISE_ORDER = [
  "contar-hasta-5",
  "predecir-range-3",
  "cuenta-atras",
  "predecir-sangria",
  "suma-del-1-al-10",
  "ordenar-suma",
  "doblar-4-veces",
  "ordenar-pares",
];

/**
 * Profiles for a class of 20, chosen so the teacher's panel shows clear groups:
 * one big group (range includes the end), two medium ones and a few loose students.
 * Bigger or smaller classes repeat or cut this list.
 */
const PROFILES: { misconception: string | null; stuck?: boolean }[] = [
  { misconception: "range_includes_end" },
  { misconception: "accumulator_reset" },
  { misconception: null },
  { misconception: "range_includes_end", stuck: true },
  { misconception: "indentation_scope" },
  { misconception: "range_includes_end" },
  { misconception: "accumulator_reset" },
  { misconception: "off_by_one" },
  { misconception: "range_includes_end" },
  { misconception: "indentation_scope", stuck: true },
  { misconception: null },
  { misconception: "range_includes_end" },
  { misconception: "accumulator_reset", stuck: true },
  { misconception: "range_starts_at_one" },
  { misconception: "indentation_scope" },
  { misconception: "range_includes_end" },
  { misconception: "assign_vs_compare" },
  { misconception: "off_by_one" },
  { misconception: null },
  { misconception: "accumulator_reset" },
];

export const NAMES = [
  "Lucía Martín", "Gael García", "Martina López", "Pablo Sánchez", "Sofía Romero",
  "Álvaro Navarro", "Julia Torres", "Mateo Ruiz", "Paula Gil", "Daniel Moreno",
  "Valeria Díaz", "Adrián Castro", "Carla Ortega", "Marc Puig", "Noa Fernández",
  "Iker Etxeberria", "Lara Vidal", "Nil Ferrer", "Irene Molina", "Sergio Ramos",
  "Aitana Prieto", "Leo Delgado", "Alba Serrano", "Bruno Cano", "Claudia Iglesias",
];

/** mulberry32: a small seeded random generator, so the same seed gives the same class. */
export function seededRandom(seed: number): () => number {
  let h = seed >>> 0;
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The correct answer of an exercise, to send when a student finally solves it. */
export function correctAnswer(exercise: SeedExercise): string {
  if (exercise.type === "fix") return exercise.solution ?? exercise.code;
  if (exercise.type === "predict") return exercise.expectedOutput;
  return exercise.code;
}

type Options = { students: number; speed: number; seed: number };

/** Builds the plan of the whole class. Delays are already divided by `speed`. */
export function planClass(exercises: SeedExercise[], attempts: SeedAttempt[], options: Options): StudentPlan[] {
  const random = seededRandom(options.seed);
  const between = (min: number, max: number) => min + random() * (max - min);
  // A student thinks for 6–20 s before each try, and 4–10 s before writing to the Tutor.
  const think = () => Math.round((between(6_000, 20_000) / options.speed));
  const write = () => Math.round((between(4_000, 10_000) / options.speed));

  const byId = new Map(exercises.map((e) => [e.id, e]));
  const order = EXERCISE_ORDER.filter((id) => byId.has(id));

  const plans = Array.from({ length: options.students }, (_, i): StudentPlan => {
    const profile = PROFILES[i % PROFILES.length];
    const round = Math.floor(i / NAMES.length);
    const name = NAMES[i % NAMES.length] + (round > 0 ? ` ${round + 1}` : "");
    const ahead = profile.misconception === null;
    // Those ahead finish everything; the rest are somewhere in the middle of the list.
    // Everyone else reaches at least the first exercise where their error shows up (stuck
    // students, the second one, so they get stuck twice).
    const withError = order
      .map((id, index) => ({ id, index }))
      .filter(({ id }) => attempts.some((a) => a.exerciseId === id && a.expectedCategory === profile.misconception))
      .map(({ index }) => index);
    const mustReach = (profile.stuck ? withError[1] : withError[0]) ?? 0;
    const reach = ahead ? order.length : Math.max(3, mustReach + 1, Math.floor(between(4, order.length + 1)));

    // The first action is joining the class a little late, so the map fills up gradually.
    const actions: Action[] = [];
    let firstDelay = Math.round(between(0, 8_000) / options.speed);
    const delay = (next: () => number) => {
      const d = firstDelay + next();
      firstDelay = 0;
      return d;
    };

    let leavesPending = !ahead && !profile.stuck;
    for (const exerciseId of order.slice(0, reach)) {
      const exercise = byId.get(exerciseId)!;
      const wrong = ahead
        ? []
        : attempts.filter((a) => a.exerciseId === exerciseId && a.expectedCategory === profile.misconception);
      // One or two different wrong tries (stuck students: 3, repeating if needed), then maybe ask the Tutor.
      const shuffled = wrong.slice().sort(() => random() - 0.5);
      const count = wrong.length === 0 ? 0 : profile.stuck ? 3 : random() < 0.5 ? 1 : 2;
      const length = profile.stuck ? count : Math.min(count, shuffled.length);
      const tries = Array.from({ length }, (_, k) => shuffled[k % shuffled.length]);
      for (const attempt of tries) {
        actions.push({ kind: "attempt", exerciseId, answer: attempt.answer, passed: false, delayMs: delay(think) });
        if (attempt.studentMessage) {
          actions.push({ kind: "tutor", exerciseId, message: attempt.studentMessage, delayMs: delay(write) });
        }
      }
      if (tries.length > 0 && profile.stuck) continue; // stuck: gives up on this one
      if (tries.length > 0 && leavesPending) {
        leavesPending = false; // the first one with their error stays unsolved
        continue;
      }
      actions.push({ kind: "attempt", exerciseId, answer: correctAnswer(exercise), passed: true, delayMs: delay(think) });
    }
    return { name, misconception: profile.misconception, stuck: profile.stuck ?? false, actions };
  });
  return [...plans, planGuion(byId, options.speed), ...ATASCADOS.map((a) => planAtascado(a, byId, options.speed))];
}

/**
 * The scripted student of the demo: their file shows the diagnosis changing when they talk to
 * the Tutor. First try, ambiguous: «El ascensor que no llega abajo» unchanged (it stops at floor 1 and
 * the ground-floor bell never rings, #260). With the code alone the Diagnosticador says `off_by_one`;
 * after the message, `range_includes_end` (#86; measured again with the new exercise in #260).
 * Then they solve it, so the demo groups do not change.
 */
export const GUION = {
  name: "Hugo Medina",
  exerciseId: "cuenta-atras",
  answer: 'for planta in range(7, 0, -1):\n    if planta == 0:\n        print("🔔 Planta baja")\n    else:\n        print("Planta", planta)\n',
  message: "creía que range(7, 0, -1) llegaba hasta el 0, que el último número también entraba",
  /** Solved first, so Hugo looks like any other student in the map. */
  warmUp: ["contar-hasta-5", "predecir-range-3"],
} as const;

function planGuion(byId: Map<string, SeedExercise>, speed: number): StudentPlan {
  // Fixed delays: the same every run. Hugo waits a little before writing, like a real student.
  const wait = (ms: number) => Math.round(ms / speed);
  const solve = (exerciseId: string, delayMs: number): Action => ({
    kind: "attempt",
    exerciseId,
    answer: correctAnswer(byId.get(exerciseId)!),
    passed: true,
    delayMs,
  });
  return {
    name: GUION.name,
    misconception: "range_includes_end",
    stuck: false,
    scripted: true,
    actions: [
      ...GUION.warmUp.filter((id) => byId.has(id)).map((id, i) => solve(id, wait(i === 0 ? 4_000 : 10_000))),
      { kind: "attempt", exerciseId: GUION.exerciseId, answer: GUION.answer, passed: false, delayMs: wait(12_000) },
      { kind: "tutor", exerciseId: GUION.exerciseId, message: GUION.message, delayMs: wait(8_000), always: true },
      solve(GUION.exerciseId, wait(15_000)),
    ],
  };
}

/**
 * «Atascados sin pedir ayuda» (#111, #114): students stuck in a single exercise (3 failed tries),
 * so they are not in «Necesitan apoyo» (that needs 2). Their answers are none of the typical
 * errors (the `other` cases of attempts-dificiles.json, 7 of 7 `other` in the evaluation), so
 * the demo groups do not change. Two never ask the Tutor; one asks once, even with --tutor 0,
 * and so does not appear in the warning.
 */
export const ATASCADOS = [
  {
    name: "Elena Rubio",
    exerciseId: "cuenta-atras",
    answer: 'for planta in range(7, -1, -1):\n    if planta == 0:\n        print("Planta baja")\n    else:\n        print("Planta", planta)\n',
    message: null,
  },
  {
    name: "Óscar Vega",
    exerciseId: "doblar-4-veces",
    answer: 'saben = 1\nfor recreo in range(5):\n    saben = saben * 2\nprint("Lo saben", saben\n',
    message: null,
  },
  {
    name: "Marta Soler",
    exerciseId: "suma-del-1-al-10",
    answer: 'total = 0\nfor letra in "cocodrilo":\n    if letra == "o":\n        total = total + 1\nprint("total")\n',
    message: "me sale la palabra total en vez del número, no sé qué pasa",
  },
] as const;

function planAtascado(a: (typeof ATASCADOS)[number], byId: Map<string, SeedExercise>, speed: number): StudentPlan {
  const wait = (ms: number) => Math.round(ms / speed);
  const actions: Action[] = [];
  // Solves the first exercise, so the row in the map does not look empty.
  if (byId.has("contar-hasta-5")) {
    actions.push({
      kind: "attempt",
      exerciseId: "contar-hasta-5",
      answer: correctAnswer(byId.get("contar-hasta-5")!),
      passed: true,
      delayMs: wait(5_000),
    });
  }
  for (let i = 0; i < 3; i++) {
    actions.push({ kind: "attempt", exerciseId: a.exerciseId, answer: a.answer, passed: false, delayMs: wait(9_000) });
  }
  if (a.message) {
    actions.push({ kind: "tutor", exerciseId: a.exerciseId, message: a.message, delayMs: wait(6_000), always: true });
  }
  return { name: a.name, misconception: "other", stuck: false, stuckAlone: a.message ? "asked" : "silent", actions };
}
