import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getExercises } from "@/lib/exercises";
import { BANCO_DIR, bancoPorError, getBanco, normalizarBorrador, validarReto, type BorradorModelo } from "@/lib/exercises/banco";
import { runPython } from "@/lib/seed/python";
import { MISCONCEPTION_IDS } from "@/lib/types";

const hasPython = (() => {
  try {
    return execFileSync("python3", ["--version"], { encoding: "utf8", stdio: "pipe" }).startsWith("Python 3");
  } catch {
    return false;
  }
})();

/** A fake python3: each program prints what the table says (unknown programs: a SyntaxError). */
const fake = (outputs: Record<string, string>) => (code: string) => outputs[code] ?? "SyntaxError: invalid syntax\n";

const FIX = {
  id: "las-velas",
  type: "fix",
  title: "Las velas",
  statement: "Enciende las 3 velas.",
  targetMisconception: "range_includes_end",
  code: 'for v in range(1, 3):\n    print("🕯️", v)\nprint("¡A soplar!")\n',
  solution: 'for v in range(1, 4):\n    print("🕯️", v)\nprint("¡A soplar!")\n',
  expectedOutput: "🕯️ 1\n🕯️ 2\n🕯️ 3\n¡A soplar!\n",
  hints: ["¿Cuántas velas salen?", "Mira el segundo número de range.", "Ejemplo parecido: range(1, 2) da solo el 1."],
};
const SALIDAS_FIX = { [FIX.code]: "🕯️ 1\n🕯️ 2\n¡A soplar!\n", [FIX.solution]: FIX.expectedOutput };

describe("validarReto (con un python3 falso)", () => {
  it("un fix bien hecho pasa", () => {
    expect(validarReto(FIX, fake(SALIDAS_FIX))).toMatchObject({ ok: true, exercise: { id: "las-velas" } });
  });

  it("fix: el código con el error ya da la salida, o la solución no la da", () => {
    const ya = validarReto(FIX, fake({ [FIX.code]: FIX.expectedOutput, [FIX.solution]: FIX.expectedOutput }));
    expect(ya).toEqual({ ok: false, motivos: ["El código con el error ya da la salida esperada: no hay nada que arreglar."] });
    const mal = validarReto(FIX, fake({ [FIX.code]: "🕯️ 1\n" }));
    expect(mal.ok || mal.motivos).toEqual(["La solución no da la salida esperada: imprime «SyntaxError: invalid syntax»."]);
  });

  it("predict: expectedOutput tiene que ser lo que imprime de verdad", () => {
    const predict = { ...FIX, type: "predict", solution: undefined };
    const result = validarReto(predict, fake({ [FIX.code]: "🕯️ 1\n🕯️ 2\n¡A soplar!\n" }));
    expect(result.ok || result.motivos).toEqual(["expectedOutput no es lo que imprime de verdad: imprime «🕯️ 1 ⏎ 🕯️ 2 ⏎ ¡A soplar!»."]);
  });

  it("parsons: el orden correcto da la salida y las líneas desordenadas no", () => {
    const parsons = { ...FIX, type: "parsons", solution: undefined, code: FIX.solution };
    expect(validarReto(parsons, fake({ [FIX.solution]: FIX.expectedOutput })).ok).toBe(true);
    // If every order printed the same, there would be nothing to put in order.
    const result = validarReto(parsons, () => FIX.expectedOutput);
    expect(result.ok || result.motivos).toEqual(["Las líneas desordenadas y sin sangría ya dan la salida: no hay nada que ordenar."]);
  });

  it("una pista que da la solución no pasa (el mismo filtro que el Tutor)", () => {
    const chivato = { ...FIX, hints: [FIX.hints[0], "Cambia la línea por for v in range(1, 4):", FIX.hints[2]] };
    const result = validarReto(chivato, fake(SALIDAS_FIX));
    expect(result.ok || result.motivos).toEqual(["La pista 2 da la solución."]);
  });

  it("fuera de exerciseSchema, de 3–6 líneas o del Python de iniciación, no pasa", () => {
    const dosPistas = validarReto({ ...FIX, hints: FIX.hints.slice(0, 2) }, fake(SALIDAS_FIX));
    expect(dosPistas.ok || dosPistas.motivos[0]).toMatch(/^No pasa exerciseSchema: .*hints/);

    const corto = { ...FIX, code: 'for v in range(1, 3): print(v)\nprint("¡A soplar!")\n' };
    const largo = { ...FIX, code: `import random\n${FIX.code}x = 1\ny = 2\nz = 3\n` };
    const motivos = (r: ReturnType<typeof validarReto>) => (r.ok ? [] : r.motivos);
    expect(motivos(validarReto(corto, fake(SALIDAS_FIX)))).toContain("El código tiene 2 líneas; tienen que ser de 3 a 6.");
    expect(motivos(validarReto(largo, fake(SALIDAS_FIX)))).toEqual(
      expect.arrayContaining(["El código tiene 7 líneas; tienen que ser de 3 a 6.", "El código usa import, que no es Python de iniciación."]),
    );
  });

  it("una salida que es solo «1, 2, 3…» no pasa", () => {
    const lista = { ...FIX, type: "predict", solution: undefined, expectedOutput: "1\n2\n3\n4\n" };
    const result = validarReto(lista, fake({ [FIX.code]: "1\n2\n3\n4\n" }));
    expect(result.ok || result.motivos).toEqual(["La salida es solo una lista de números seguidos («imprime del 1 al N»)."]);
  });
});

describe("normalizarBorrador", () => {
  const borrador: BorradorModelo = {
    id: "",
    type: "predict",
    title: "El salto de la Rana ",
    statement: " Lee el programa. ",
    code: "for i in range(3):\r\n    print(i)\r\n\r\n",
    solution: "esto no va en un predict",
    expectedOutput: "0\n1\n2",
    hints: [" a ", "b", "c"],
    entendidoFamilia: "  ",
  };

  it("fija el error pedido, saca el id del título y deja un solo salto de línea al final", () => {
    const ocupados = new Set(["el-salto-de-la-rana"]);
    const raw = normalizarBorrador(borrador, "off_by_one", ocupados);
    expect(raw).toEqual({
      id: "el-salto-de-la-rana-2",
      type: "predict",
      title: "El salto de la Rana",
      statement: "Lee el programa.",
      targetMisconception: "off_by_one",
      code: "for i in range(3):\n    print(i)\n",
      expectedOutput: "0\n1\n2\n",
      hints: ["a", "b", "c"],
    });
    expect(ocupados.has("el-salto-de-la-rana-2")).toBe(true);
  });
});

describe("el banco (lib/exercises/banco)", () => {
  it("tiene 16 retos válidos, al menos 2 por error típico y de los tres tipos", async () => {
    const banco = await getBanco();
    expect(banco).toHaveLength(16);
    for (const id of MISCONCEPTION_IDS) expect((await bancoPorError(id)).length, id).toBeGreaterThanOrEqual(2);
    expect(new Set(banco.map((e) => e.type))).toEqual(new Set(["fix", "predict", "parsons"]));
  });

  it("no repite ningún id ni título de la clase, y la lista de la clase no cambia", async () => {
    const clase = await getExercises();
    const banco = await getBanco();
    expect(clase).toHaveLength(8);
    const idsClase = new Set(clase.map((e) => e.id));
    const titulosClase = new Set(clase.map((e) => e.title));
    for (const reto of banco) {
      expect(idsClase.has(reto.id), reto.id).toBe(false);
      expect(titulosClase.has(reto.title), reto.title).toBe(false);
    }
    expect(new Set(banco.map((e) => e.title)).size).toBe(banco.length);
  });

  it("sin capibaras: el guiño va en el alumnito (#259)", () => {
    for (const file of readdirSync(BANCO_DIR).filter((f) => f.endsWith(".json"))) {
      expect(readFileSync(path.join(BANCO_DIR, file), "utf8").toLowerCase(), file).not.toContain("capibara");
    }
  });

  it.skipIf(!hasPython)("cada reto pasa las mismas validaciones que el generador, ejecutado con python3", async () => {
    for (const reto of await getBanco()) {
      const result = validarReto(reto, runPython);
      expect(result.ok || result.motivos, reto.id).toBe(true);
    }
    // Runs python3 several times per reto: with the whole suite in parallel it takes longer than the default 5 s.
  }, 60_000);
});
