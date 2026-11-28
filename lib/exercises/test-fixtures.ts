// Raw exercises (as they would be in lib/exercises/data/*.json) for tests only.

export const hints = [
  "¿Cuál es el último número que imprime ahora?",
  "Fíjate en el segundo número que le pasas a range.",
  "Ejemplo parecido: range(0, 3) da 0, 1 y 2.",
];

export const fixRaw = {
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

export const predictRaw = {
  id: "que-imprime",
  type: "predict",
  title: "¿Qué imprime?",
  statement: "Escribe qué imprimirá este programa.",
  targetMisconception: "range_starts_at_one",
  code: "for i in range(3):\n    print(i)\n",
  expectedOutput: "0\n1\n2\n",
  hints,
};

export const parsonsRaw = {
  id: "sumar-lista",
  type: "parsons",
  title: "Sumar una lista",
  statement: "Ordena las líneas para que imprima la suma.",
  targetMisconception: "accumulator_reset",
  code: "total = 0\nfor n in [1, 2, 3]:\n    total = total + n\nprint(total)\n",
  expectedOutput: "6\n",
  hints,
};
