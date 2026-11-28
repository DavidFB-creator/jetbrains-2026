import { describe, expect, it } from "vitest";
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
  it("blocks the expected output", () => {
    expect(revealsSolution("Imprime:\n0\n1\n2", predecir)).toBe(true);
  });

  it("lets other numbers through", () => {
    expect(revealsSolution("¿Con qué número empieza range si no le dices nada?", predecir)).toBe(false);
    expect(revealsSolution("Ejemplo parecido: range(2) da 0 y 1.", predecir)).toBe(false);
  });

  it("blocks a single-line answer only when it is the whole line", () => {
    const single: Exercise = { ...predecir, expectedOutput: "16\n" };
    expect(revealsSolution("Imprime\n16", single)).toBe(true);
    expect(revealsSolution("¿Cuántas veces se dobla? 16 no es la única opción.", single)).toBe(false);
  });
});
