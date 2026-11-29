import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { Exercise } from "@/lib/types";
import { getExercise, getExercises, getMisconceptions, parseExercise, toPublic } from "./index";
import { fixRaw as fix, hints, parsonsRaw as parsons, predictRaw as predict } from "./test-fixtures";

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
    expect(await getExercises("es", missing)).toEqual([]);
    expect(await getMisconceptions("es", missing)).toEqual([]);
  });

  it("lee y valida los ejercicios y errores.json de la carpeta", async () => {
    dir = await mkdtemp(path.join(tmpdir(), "radar-"));
    await write("contar-hasta-5.json", fix);
    await write("que-imprime.json", predict);
    await write("errores.json", [
      { id: "range_includes_end", name: "range incluye el final", description: "…", example: "range(5)" },
    ]);

    expect((await getExercises("es", dir)).map((e) => e.id)).toEqual(["contar-hasta-5", "que-imprime"]);
    expect((await getExercise("contar-hasta-5", "es", dir))?.type).toBe("fix");
    expect(await getExercise("no-existe", "es", dir)).toBeUndefined();
    expect((await getMisconceptions("es", dir))[0].id).toBe("range_includes_end");
  });

  it("guarda lo leído en memoria y lo vuelve a leer cuando cambia un archivo", async () => {
    dir = await mkdtemp(path.join(tmpdir(), "radar-"));
    await write("contar-hasta-5.json", fix);

    const first = await getExercises("es", dir);
    const second = await getExercises("es", dir);
    expect(second[0]).toBe(first[0]); // same object: not parsed again

    await write("contar-hasta-5.json", { ...fix, title: "Contar hasta 5, versión nueva" });
    expect((await getExercises("es", dir))[0].title).toBe("Contar hasta 5, versión nueva");

    await write("que-imprime.json", predict); // a new file is picked up too
    expect((await getExercises("es", dir)).map((e) => e.id)).toEqual(["contar-hasta-5", "que-imprime"]);
  });

  it("falla si el id no coincide con el nombre del archivo", async () => {
    dir = await mkdtemp(path.join(tmpdir(), "radar-"));
    await write("otro-nombre.json", fix);
    await expect(getExercises("es", dir)).rejects.toThrow(/otro-nombre\.json/);
  });

  it("falla con el nombre del archivo si el JSON está roto", async () => {
    dir = await mkdtemp(path.join(tmpdir(), "radar-"));
    await write("roto.json", "{ no es json");
    await expect(getExercises("es", dir)).rejects.toThrow(/roto\.json/);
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
