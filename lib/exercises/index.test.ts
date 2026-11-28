import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { Exercise } from "@/lib/types";
import { getExercise, getExercises, getMisconceptions, parseExercise, toPublic } from "./index";

const hints = [
  "¿Cuál es el último número que imprime ahora?",
  "Fíjate en el segundo número que le pasas a range.",
  "Ejemplo parecido: range(0, 3) da 0, 1 y 2.",
];

const fix = {
  id: "contar-hasta-5",
  type: "fix",
  title: "Contar hasta 5",
  statement: "El programa debería imprimir los números del 1 al 5, uno por línea.",
  targetMisconception: "range_includes_end",
  code: "for i in range(1, 5):\n    print(i)\n",
  solution: "for i in range(1, 6):\n    print(i)\n",
  expectedOutput: "1\n2\n3\n4\n5\n",
  hints,
};

const predict = {
  id: "que-imprime",
  type: "predict",
  title: "¿Qué imprime?",
  statement: "Escribe qué imprimirá este programa.",
  targetMisconception: "range_starts_at_one",
  code: "for i in range(3):\n    print(i)\n",
  expectedOutput: "0\n1\n2\n",
  hints,
};

const parsons = {
  id: "sumar-lista",
  type: "parsons",
  title: "Sumar una lista",
  statement: "Ordena las líneas para que imprima la suma.",
  targetMisconception: "accumulator_reset",
  code: "total = 0\nfor n in [1, 2, 3]:\n    total = total + n\nprint(total)\n",
  expectedOutput: "6\n",
  hints,
};

describe("parseExercise", () => {
  it.each([fix, predict, parsons])("acepta un ejercicio $type válido", (raw) => {
    expect(parseExercise(raw)).toMatchObject({ id: raw.id, type: raw.type });
  });

  it.each([
    ["sin expectedOutput", { ...fix, expectedOutput: undefined }],
    ["fix sin solution", { ...fix, solution: undefined }],
    ["predict con solution", { ...predict, solution: "print(0)" }],
    ["tipo desconocido", { ...fix, type: "write" }],
    ["error típico fuera de la lista", { ...fix, targetMisconception: "no_existe" }],
    ["menos de 3 pistas", { ...fix, hints: hints.slice(0, 2) }],
    ["id que no es kebab-case", { ...fix, id: "Contar Hasta 5" }],
    ["no es un objeto", "hola"],
  ])("rechaza un ejercicio mal formado: %s", (_, raw) => {
    expect(() => parseExercise(raw, "malo.json")).toThrow(/malo\.json/);
  });
});

describe("getExercises / getExercise / getMisconceptions", () => {
  let dir: string;
  const write = (name: string, data: unknown) =>
    writeFile(path.join(dir, name), typeof data === "string" ? data : JSON.stringify(data));

  afterEach(async () => {
    if (dir) await rm(dir, { recursive: true, force: true });
  });

  it("devuelve listas vacías si aún no hay contenido", async () => {
    const missing = path.join(tmpdir(), "radar-no-existe");
    expect(await getExercises(missing)).toEqual([]);
    expect(await getMisconceptions(missing)).toEqual([]);
  });

  it("lee y valida los ejercicios y errores.json de la carpeta", async () => {
    dir = await mkdtemp(path.join(tmpdir(), "radar-"));
    await write("contar-hasta-5.json", fix);
    await write("que-imprime.json", predict);
    await write("errores.json", [
      { id: "range_includes_end", name: "range incluye el final", description: "…", example: "range(5)" },
    ]);

    expect((await getExercises(dir)).map((e) => e.id)).toEqual(["contar-hasta-5", "que-imprime"]);
    expect((await getExercise("contar-hasta-5", dir))?.type).toBe("fix");
    expect(await getExercise("no-existe", dir)).toBeUndefined();
    expect((await getMisconceptions(dir))[0].id).toBe("range_includes_end");
  });

  it("falla si el id no coincide con el nombre del archivo", async () => {
    dir = await mkdtemp(path.join(tmpdir(), "radar-"));
    await write("otro-nombre.json", fix);
    await expect(getExercises(dir)).rejects.toThrow(/otro-nombre\.json/);
  });

  it("falla con el nombre del archivo si el JSON está roto", async () => {
    dir = await mkdtemp(path.join(tmpdir(), "radar-"));
    await write("roto.json", "{ no es json");
    await expect(getExercises(dir)).rejects.toThrow(/roto\.json/);
  });
});

describe("toPublic", () => {
  const all = [fix, predict, parsons].map((raw) => parseExercise(raw));

  it.each(all)("nunca incluye solution, hints ni targetMisconception ($type)", (exercise) => {
    const pub = toPublic(exercise);
    expect(pub).not.toHaveProperty("solution");
    expect(pub).not.toHaveProperty("hints");
    expect(pub).not.toHaveProperty("targetMisconception");
    expect(JSON.stringify(pub)).not.toContain("range(1, 6)"); // the fix solution never leaks
  });

  it("en predict no hay expectedOutput", () => {
    const pub = toPublic(parseExercise(predict));
    expect(pub).not.toHaveProperty("expectedOutput");
    expect(pub).toMatchObject({ type: "predict", code: predict.code });
  });

  it("en fix se mantienen code y expectedOutput", () => {
    expect(toPublic(parseExercise(fix))).toMatchObject({ code: fix.code, expectedOutput: fix.expectedOutput });
  });

  it("en parsons hay lines desordenadas y sin sangría en lugar de code", () => {
    const exercise = parseExercise(parsons) as Extract<Exercise, { type: "parsons" }>;
    const pub = toPublic(exercise);
    if (pub.type !== "parsons") throw new Error("tipo inesperado");

    const original = exercise.code.split("\n").map((l) => l.trim()).filter(Boolean);
    expect(pub).not.toHaveProperty("code");
    expect(pub.lines.every((l) => l === l.trimStart())).toBe(true);
    expect([...pub.lines].sort()).toEqual([...original].sort());
    expect(pub.lines).not.toEqual(original);
    expect(toPublic(exercise)).toEqual(pub); // stable order for the same exercise
  });
});
