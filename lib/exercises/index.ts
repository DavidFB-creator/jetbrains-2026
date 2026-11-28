import "server-only";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import {
  MISCONCEPTION_IDS,
  type Exercise,
  type Misconception,
  type PublicExercise,
} from "@/lib/types";

/** Content folder (role `contenido`): one `<id>.json` per exercise, plus `errores.json`. */
export const EXERCISES_DIR = path.join(process.cwd(), "lib", "exercises", "data");
const MISCONCEPTIONS_FILE = "errores.json";

const misconceptionId = z.enum(MISCONCEPTION_IDS);
// Non-blank, but kept as is: code and expected output depend on exact whitespace.
const text = z.string().refine((s) => s.trim().length > 0, "no puede estar vacío");

const base = {
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "id en kebab-case, igual que el nombre del archivo"),
  title: text,
  statement: text,
  targetMisconception: misconceptionId,
  code: text,
  expectedOutput: text,
  hints: z.tuple([text, text, text]),
  // Optional, for the families' summary (#200): what solving it shows. Filled in with the content.
  entendidoFamilia: text.optional(),
};
// `solution` only exists in `fix`.
const noSolution = z.never({ error: "solution solo existe en ejercicios fix" }).optional();

export const exerciseSchema = z.discriminatedUnion("type", [
  z.object({ ...base, type: z.literal("fix"), solution: text }),
  z.object({ ...base, type: z.literal("predict"), solution: noSolution }),
  z.object({ ...base, type: z.literal("parsons"), solution: noSolution }),
]);

export const misconceptionSchema = z.object({
  id: misconceptionId,
  name: text,
  description: text,
  example: text,
  // Optional, for the families' summary (#198); filled in by `contenido`.
  temaFamilia: text.optional(),
  consejoFamilia: text.optional(),
});

/** Validates one exercise. Throws an Error that names `source` and the invalid fields. */
export function parseExercise(raw: unknown, source = "ejercicio"): Exercise {
  const result = exerciseSchema.safeParse(raw);
  if (!result.success) {
    throw new Error(`${source} no es un ejercicio válido:\n${z.prettifyError(result.error)}`);
  }
  const { solution, ...rest } = result.data;
  return (rest.type === "fix" ? { ...rest, solution } : rest) as Exercise;
}

async function readJson(file: string): Promise<unknown> {
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch (error) {
    throw new Error(`No se puede leer ${path.basename(file)}: ${(error as Error).message}`);
  }
}

async function listJsonFiles(dir: string): Promise<string[]> {
  try {
    return (await readdir(dir)).filter((f) => f.endsWith(".json")).sort();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return []; // no content yet
    throw error;
  }
}

// Parsed content stays in memory until a file changes (name, size or modification
// time): /api/clase/mapa polls every few seconds, and a stat is much cheaper than
// reading and validating every JSON again. Editing a file is picked up on the next call.
const cache = new Map<string, { signature: string; value: unknown }>();

async function cached<T>(key: string, dir: string, files: string[], load: () => Promise<T>): Promise<T> {
  const stats = await Promise.all(files.map((f) => stat(path.join(/*turbopackIgnore: true*/ dir, f))));
  const signature = files.map((f, i) => `${f}:${stats[i].size}:${stats[i].mtimeMs}`).join("|");
  const hit = cache.get(key);
  if (hit?.signature === signature) return hit.value as T;
  const value = await load(); // if it throws (invalid content), nothing is cached
  cache.set(key, { signature, value });
  return value;
}

/** All exercises, complete and validated (server only). Empty if there is no content yet. */
export async function getExercises(dir: string = EXERCISES_DIR): Promise<Exercise[]> {
  const files = (await listJsonFiles(dir)).filter((f) => f !== MISCONCEPTIONS_FILE);
  const exercises = await cached(`exercises:${dir}`, dir, files, async () => {
    const parsed: Exercise[] = [];
    for (const file of files) {
      const exercise = parseExercise(await readJson(path.join(/*turbopackIgnore: true*/ dir, file)), file);
      if (`${exercise.id}.json` !== file) {
        throw new Error(`${file}: el id "${exercise.id}" tiene que coincidir con el nombre del archivo`);
      }
      parsed.push(exercise);
    }
    return parsed;
  });
  return [...exercises];
}

/** One complete exercise (server only), or `undefined` if it does not exist. */
export async function getExercise(id: string, dir: string = EXERCISES_DIR): Promise<Exercise | undefined> {
  return (await getExercises(dir)).find((e) => e.id === id);
}

/** The closed list of typical errors (errores.json). Empty if there is no content yet. */
export async function getMisconceptions(dir: string = EXERCISES_DIR): Promise<Misconception[]> {
  if (!(await listJsonFiles(dir)).includes(MISCONCEPTIONS_FILE)) return [];
  const list = await cached(`misconceptions:${dir}`, dir, [MISCONCEPTIONS_FILE], async () => {
    const result = z.array(misconceptionSchema).safeParse(await readJson(path.join(/*turbopackIgnore: true*/ dir, MISCONCEPTIONS_FILE)));
    if (!result.success) {
      throw new Error(`${MISCONCEPTIONS_FILE} no es válido:\n${z.prettifyError(result.error)}`);
    }
    return result.data;
  });
  return [...list];
}

/**
 * What the client may see. Never `solution` or `hints` (nor `targetMisconception`,
 * which would name the bug). `predict` has no `expectedOutput`, and `parsons`
 * sends `lines` (unindented, shuffled) instead of `code`.
 */
export function toPublic(exercise: Exercise): PublicExercise {
  const { id, title, statement } = exercise;
  switch (exercise.type) {
    case "fix":
      return { id, type: "fix", title, statement, code: exercise.code, expectedOutput: exercise.expectedOutput };
    case "predict":
      return { id, type: "predict", title, statement, code: exercise.code };
    case "parsons":
      return {
        id,
        type: "parsons",
        title,
        statement,
        lines: shuffleLines(exercise.id, exercise.code),
        expectedOutput: exercise.expectedOutput,
      };
  }
}

/** Unindented, non-empty lines in a stable order (seeded by id) that never matches the original. */
function shuffleLines(seed: string, code: string): string[] {
  const lines = code
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  const random = seededRandom(seed);
  const shuffled = [...lines];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  // If it came out in the original order, rotate by one (only possible when lines differ).
  if (shuffled.every((line, i) => line === lines[i]) && new Set(lines).size > 1) {
    shuffled.push(shuffled.shift()!);
  }
  return shuffled;
}

// mulberry32, seeded with a hash of the string.
function seededRandom(seed: string): () => number {
  let h = 2166136261;
  for (const char of seed) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
