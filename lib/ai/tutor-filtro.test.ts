import { describe, expect, it } from "vitest";
import { getExercises } from "@/lib/exercises";
import type { Exercise } from "@/lib/types";
import { revealsSolution } from "./tutor-filtro";

// Same shape as the real content in lib/exercises/data.
const hints: [string, string, string] = ["a", "b", "c"];

const contar: Exercise = {
  id: "contar-hasta-5",
  type: "fix",
  title: "Contar hasta 5",
  statement: "Debería imprimir del 1 al 5.",
  targetMisconception: "range_includes_end",
  code: "for i in range(1, 5):\n    print(i)\n",
  solution: "for i in range(1, 6):\n    print(i)\n",
  expectedOutput: "1\n2\n3\n4\n5\n",
  hints,
};

const doblar: Exercise = {
  id: "doblar-4-veces",
  type: "fix",
  title: "Doblar cuatro veces",
  statement: "Debería imprimir 16.",
  targetMisconception: "assign_vs_compare",
  code: "x = 1\nfor i in range(4):\n    x == x * 2\nprint(x)\n",
  solution: "x = 1\nfor i in range(4):\n    x = x * 2\nprint(x)\n",
  expectedOutput: "16\n",
  hints,
};

const sumar: Exercise = {
  id: "sumar",
  type: "fix",
  title: "Sumar",
  statement: "Debería imprimir 6.",
  targetMisconception: "accumulator_reset",
  code: "for i in range(1, 4):\n    total = 0\n    total = total + i\nprint(total)\n",
  solution: "total = 0\nfor i in range(1, 4):\n    total = total + i\nprint(total)\n",
  expectedOutput: "6\n",
  hints,
};

const ordenar: Exercise = {
  id: "ordenar-suma",
  type: "parsons",
  title: "Ordenar la suma",
  statement: "Ordena las líneas.",
  targetMisconception: "accumulator_reset",
  code: "total = 0\nfor i in range(1, 4):\n    total = total + i\nprint(total)\n",
  expectedOutput: "6\n",
  hints,
};

const predecir: Exercise = {
  id: "predecir-range-3",
  type: "predict",
  title: "Predecir range(3)",
  statement: "¿Qué imprime?",
  targetMisconception: "range_starts_at_one",
  code: "for i in range(3):\n    print(i)\n",
  expectedOutput: "0\n1\n2\n",
  hints,
};

describe("revealsSolution: fix", () => {
  it("blocks the corrected line, with or without Markdown or spacing", () => {
    expect(revealsSolution("Cámbialo por:\n```python\nfor i in range(1, 6):\n```", contar)).toBe(true);
    expect(revealsSolution("Prueba `for i in range(1,6):`", contar)).toBe(true);
  });

  it("blocks the exact change even without the whole line", () => {
    expect(revealsSolution("Tienes que poner range(1, 6).", contar)).toBe(true);
    expect(revealsSolution("Usa x = x * 2 dentro del bucle.", doblar)).toBe(true);
  });

  it("blocks a moved line that fixes the bug", () => {
    expect(revealsSolution("Pon total = 0 antes del for:\ntotal = 0\nfor i in range(1, 4):", sumar)).toBe(true);
    // Lines that already exist in the buggy code are not the solution by themselves.
    expect(revealsSolution("Mira la línea total = 0. ¿Cuántas veces se ejecuta?", sumar)).toBe(false);
    // Neither are pairs that are already together in the buggy code.
    expect(revealsSolution("Fíjate en esto:\ntotal = 0\ntotal = total + i", sumar)).toBe(false);
  });

  it("lets questions and hints through", () => {
    expect(revealsSolution("¿Cuál es el último número que imprime ahora?", contar)).toBe(false);
    expect(revealsSolution("Fíjate en el segundo número que le pasas a range.", contar)).toBe(false);
    expect(revealsSolution("Ejemplo parecido: range(0, 3) da 0, 1 y 2.", contar)).toBe(false);
    expect(revealsSolution("Mira el operador de la línea x == x * 2: ¿guarda algo en x?", doblar)).toBe(false);
  });
});

describe("revealsSolution: parsons", () => {
  it("blocks two lines in the right order", () => {
    expect(revealsSolution("Empieza así:\ntotal = 0\nfor i in range(1, 4):", ordenar)).toBe(true);
  });

  it("lets a single line through", () => {
    expect(revealsSolution("¿Dónde debería ir total = 0, dentro o fuera del bucle?", ordenar)).toBe(false);
  });
});

describe("revealsSolution: predict", () => {
  const sangria: Exercise = {
    id: "predecir-sangria",
    type: "predict",
    title: "¿Qué se repite?",
    statement: "Escribe lo que imprimirá.",
    targetMisconception: "indentation_scope",
    code: 'for i in range(3):\n    print("hola")\nprint("adiós")\n',
    expectedOutput: "hola\nhola\nhola\nadiós\n",
    hints,
  };

  it("blocks the expected output in lines or with spaces", () => {
    expect(revealsSolution("Imprime:\n0\n1\n2", predecir)).toBe(true);
    expect(revealsSolution("La salida es 0 1 2", predecir)).toBe(true);
  });

  // R1-1: the output written in a sentence.
  it("blocks the expected output in a sentence, with commas and connectors", () => {
    expect(revealsSolution("Imprime 0, 1 y 2", predecir)).toBe(true);
    expect(revealsSolution("Sale hola, hola, hola y luego adiós", sangria)).toBe(true);
    expect(revealsSolution("Imprime «hola» tres veces: hola, hola, hola, y después adiós.", sangria)).toBe(true);
  });

  // #277: the Tutor can answer in Catalan or English: the same output written there is blocked too.
  it("blocks the expected output in Catalan and English sentences", () => {
    expect(revealsSolution("Imprimeix 0, 1 i 2", predecir)).toBe(true);
    expect(revealsSolution("Surt hola, hola, hola i després adiós", sangria)).toBe(true);
    expect(revealsSolution("It prints 0, 1 and then 2.", predecir)).toBe(true);
    expect(revealsSolution("hola, hola, hola, and afterwards adiós", sangria)).toBe(true);
  });

  it("lets questions in Catalan and English through", () => {
    expect(revealsSolution("Des de quin número comença range?", predecir)).toBe(false);
    expect(revealsSolution("Exemple semblant: range(2) dona 0 i 1.", predecir)).toBe(false);
    expect(revealsSolution("Which print is inside the loop, and which one comes after it?", sangria)).toBe(false);
  });

  it("lets questions and other values through", () => {
    expect(revealsSolution("¿Desde qué número empieza range?", predecir)).toBe(false);
    expect(revealsSolution("Ejemplo parecido: range(2) da 0 y 1.", predecir)).toBe(false);
    expect(revealsSolution("¿Qué print está dentro del bucle y cuál va después?", sangria)).toBe(false);
    expect(revealsSolution("Dice hola dos veces: hola, hola. ¿Y luego?", sangria)).toBe(false);
  });

  it("blocks a one-value output wherever it appears", () => {
    const single: Exercise = { ...predecir, expectedOutput: "16\n" };
    expect(revealsSolution("Imprime 16.", single)).toBe(true);
    expect(revealsSolution("¿Cuántas veces se dobla x?", single)).toBe(false);
  });
});

describe("revealsSolution: real content", () => {
  // The reference hints are the fallback when a reply is blocked: they must always get through.
  it("never blocks a reference hint of lib/exercises/data", async () => {
    const exercises = await getExercises();
    expect(exercises.length).toBeGreaterThan(0);
    const blocked = exercises.flatMap((exercise) =>
      exercise.hints.filter((hint) => revealsSolution(hint, exercise)).map((hint) => `${exercise.id}: ${hint}`),
    );
    expect(blocked).toEqual([]);
  });
});
