/**
 * Drafts extra exercises for the bank (#261) with OpenAI, outside the app, and keeps only the ones
 * that pass the same checks as the bank's test (`validarReto`, running them with python3). They go
 * to lib/exercises/banco/borradores/ (git-ignored), to be reviewed by hand: this script never
 * writes to the bank itself.
 *
 *   npm run banco:generar -- --error off_by_one --n 6
 *   npm run banco:generar -- --error assign_vs_compare --n 4 --tipo predict
 *
 * Needs OPENAI_API_KEY and OPENAI_MODEL in .env.local (the same as the app), and python3. Runs
 * with the `react-server` condition (see package.json) so the server-only modules can be imported.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";
import { aiErrorHint, getAiClient, reasoningParams } from "@/lib/ai/client";
import { getExercises, getMisconceptions } from "@/lib/exercises";
import { BORRADORES_DIR, getBanco, normalizarBorrador, validarReto, type BorradorModelo } from "@/lib/exercises/banco";
import { EXERCISE_TYPES, MISCONCEPTION_IDS, type Exercise, type ExerciseType, type Misconception, type MisconceptionId } from "@/lib/types";
import { runScript, UserError } from "./errores";

const MAX_N = 10;
/** Ordering lines only trains errors of order or indentation: for the others, fix and predict. */
const CON_PARSONS: readonly MisconceptionId[] = ["indentation_scope", "accumulator_reset"];
/** Several exercises in one answer take longer than the app's 20 s. */
const REQUEST = { timeout: 180_000, maxRetries: 1 };

/** The ideas the class exercises use or are moving to (#248, #260): the bank must not repeat them. */
const IDEAS_USADAS = [
  "una escalera o un tobogán de peldaños o bloques",
  "un ascensor que baja de planta en planta",
  "contar cuántas veces sale una letra en una palabra",
  "farolas, bombillas o taquillas pares e impares",
  "cromos o canicas que se suman por páginas o bolsillos",
  "un loro o un robot que repite una palabra y luego dice otra",
  "una planta, una hucha o algo que se duplica cada día",
  "un cohete o una cuenta atrás hasta el despegue",
  "un robot aspirador que cuenta vueltas",
  "huellas «🐾» que crecen en cada línea",
];

const borradorSchema = z.object({
  id: z.string(),
  type: z.enum(EXERCISE_TYPES),
  title: z.string(),
  statement: z.string(),
  code: z.string(),
  solution: z.string(),
  expectedOutput: z.string(),
  hints: z.array(z.string()),
  entendidoFamilia: z.string(),
});
const respuestaSchema = z.object({ ejercicios: z.array(borradorSchema) });

const INSTRUCCIONES = `Escribes borradores de ejercicios para Radar de clase, una herramienta para una clase de iniciación a la programación en Python (bucles y range), para alumnos de 12 a 16 años. Un profesor revisará cada borrador a mano: tú solo propones.

Cada ejercicio entrena UN error típico (el que se indica) y es de uno de estos tipos, porque el alumno nunca escribe código desde cero:
- fix: "code" tiene ese error y el alumno lo arregla cambiando lo mínimo. "solution" es el programa corregido. "expectedOutput" es lo que imprime "solution". "code" tiene que imprimir otra cosa (o dar un error), y la diferencia tiene que venir justo de ese error típico.
- predict: el alumno lee "code" y escribe lo que imprime. "expectedOutput" es exactamente lo que imprime "code". Elige un programa en el que alguien con ese error típico predeciría otra cosa. "solution" va vacío.
- parsons: "code" es el programa correcto, bien ordenado y con su sangría; el alumno recibe sus líneas desordenadas y sin sangría y las ordena. "expectedOutput" es lo que imprime "code". "solution" va vacío.

Estilo:
- Python de iniciación: for, range, if, print, una o dos variables y sangría. Nada de def, import, while, input, listas por comprensión ni librerías.
- "code" tiene de 3 a 6 líneas que no estén vacías (por ejemplo: una línea antes del for, el for con su cuerpo y una línea al final). Con 2 líneas no vale.
- Que tenga gracia y algo que ver al ejecutarlo: dibujos con caracteres o emojis sencillos, una pequeña historia, mensajes con texto. Nada de «imprime del 1 al N», «suma del 1 al N» ni listas de números sin más.
- Si el enunciado da números o cuenta cosas, tienen que coincidir exactamente con lo que hace el programa correcto.
- Sin nombres de personas reales ni marcas. Sin capibaras. Sin puntos, marcadores, premios, rankings ni concursos: la app nunca puntúa ni compara a nadie.
- "title": corto, en castellano, que dé ganas de abrirlo. "statement": una o dos frases en castellano, que digan qué debería pasar, sin dar la respuesta ni nombrar el error.
- "hints": exactamente 3 pistas en castellano, de más general a más concreta. La primera, una pregunta para que el alumno mire su programa o su salida. La segunda señala dónde mirar. La tercera es un «Ejemplo parecido: …» con otros números u otra situación. Ninguna da la solución: ni la línea corregida, ni el cambio exacto, ni (en predict) la salida, ni (en parsons) dos líneas seguidas en su orden.
- "entendidoFamilia": una frase para la familia, en castellano llano, de lo que demuestra quien lo resuelve («Sabe…»). Sin jerga.
- "id": en kebab-case, sin tildes, a partir del título y sin el tipo delante.
- Ejercicios distintos entre sí y distintos de las ideas que ya se usan en clase.`;

type Opciones = { error: MisconceptionId; n: number; tipo: ExerciseType | null };

function leerOpciones(argv: string[]): Opciones {
  const value = (flag: string) => {
    const i = argv.indexOf(flag);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const error = value("--error");
  if (!error || !(MISCONCEPTION_IDS as readonly string[]).includes(error)) {
    throw new UserError(`Di para qué error típico con --error: ${MISCONCEPTION_IDS.join(", ")}.`);
  }
  const n = Number(value("--n") ?? 6);
  if (!Number.isInteger(n) || n < 1 || n > MAX_N) throw new UserError(`--n tiene que ser un número entero de 1 a ${MAX_N}.`);
  const tipo = value("--tipo") ?? null;
  if (tipo !== null && !(EXERCISE_TYPES as readonly string[]).includes(tipo)) {
    throw new UserError(`--tipo tiene que ser ${EXERCISE_TYPES.join(", ")}.`);
  }
  return { error: error as MisconceptionId, n, tipo: tipo as ExerciseType | null };
}

function hayPython(): boolean {
  try {
    return execFileSync("python3", ["--version"], { encoding: "utf8", stdio: "pipe" }).startsWith("Python 3");
  } catch {
    return false;
  }
}

/** Two errors that look alike: say how each one differs, so the drafts train the one asked for. */
const MATICES: Partial<Record<MisconceptionId, string>> = {
  range_includes_end: "Aquí el fallo es creer que el número final de range también se recorre (range(1, 5) llega al 5).",
  off_by_one:
    "Aquí el fallo es un límite mal puesto por otro motivo: una cuenta atrás que no llega al final, un inicio que se salta el primero o que empieza uno antes, un paso que se pasa. No repitas el caso de range(1, n) que no llega a n: ese es otro error típico.",
};

function pedido({ n, tipo }: Opciones, error: Misconception, existentes: Exercise[]): string {
  return [
    `## Error típico: ${error.id} — ${error.name}`,
    `${error.description} Ejemplo típico: ${error.example}${MATICES[error.id] ? `\n${MATICES[error.id]}` : ""}`,
    `## Cuántos\n${n} ejercicios, ${
      tipo
        ? `todos de tipo ${tipo}`
        : CON_PARSONS.includes(error.id)
          ? "mezclando fix, predict y parsons"
          : "mezclando fix y predict (ordenar líneas no entrena este error)"
    }.`,
    `## Ideas que ya se usan en clase (no las repitas)\n${IDEAS_USADAS.map((idea) => `- ${idea}`).join("\n")}`,
    `## Ejercicios que ya existen (no repitas título ni idea)\n${existentes.map((e) => `- ${e.title}: ${e.statement}`).join("\n")}`,
  ].join("\n\n");
}

async function main() {
  const opciones = leerOpciones(process.argv.slice(2));
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // Without .env.local, getAiClient() below explains what is missing.
  }
  const ai = getAiClient();
  if (!ai) throw new UserError("Faltan OPENAI_API_KEY u OPENAI_MODEL en .env.local.");
  if (!hayPython()) {
    throw new UserError("Hace falta python3 para validar los borradores: se ejecutan uno a uno antes de guardarlos.");
  }

  const error = (await getMisconceptions()).find((m) => m.id === opciones.error);
  if (!error) throw new UserError(`No encuentro «${opciones.error}» en errores.json.`);
  const existentes = [...(await getExercises()), ...(await getBanco())];

  console.log(`▸ Pido ${opciones.n} borradores para ${error.id} («${error.name}») a ${ai.model}…`);
  const started = Date.now();
  let texto: string;
  try {
    const response = await ai.client.responses.create(
      {
        model: ai.model,
        ...reasoningParams(ai),
        instructions: INSTRUCCIONES,
        input: pedido(opciones, error, existentes),
        text: { format: zodTextFormat(respuestaSchema, "borradores") },
      },
      REQUEST,
    );
    texto = response.output_text;
  } catch (e) {
    const hint = aiErrorHint(e);
    if (hint) throw new UserError(hint);
    throw e;
  }
  const parsed = respuestaSchema.safeParse(JSON.parse(texto));
  if (!parsed.success) throw new UserError("La respuesta de OpenAI no tiene el formato esperado. Vuelve a probar.");
  const borradores: BorradorModelo[] = parsed.data.ejercicios;
  console.log(`  Recibidos ${borradores.length} en ${((Date.now() - started) / 1000).toFixed(1)} s. Los ejecuto con python3:\n`);

  // Drafts of earlier runs too: two runs can propose the same title, and the second must not overwrite the first.
  mkdirSync(BORRADORES_DIR, { recursive: true });
  const previos = readdirSync(BORRADORES_DIR).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -".json".length));
  const ocupados = new Set([...existentes.map((e) => e.id), ...previos]);
  let validos = 0;
  for (const borrador of borradores) {
    const raw = normalizarBorrador(borrador, opciones.error, ocupados);
    const resultado = validarReto(raw);
    const nombre = `${raw.id} (${raw.type}) «${raw.title}»`;
    if (resultado.ok) {
      validos++;
      const file = path.join(BORRADORES_DIR, `${raw.id}.json`);
      writeFileSync(file, `${JSON.stringify(raw, null, 2)}\n`);
      console.log(`  ✅ ${nombre} → ${path.relative(process.cwd(), file)}`);
    } else {
      console.log(`  ✘ ${nombre}`);
      for (const motivo of resultado.motivos) console.log(`      - ${motivo}`);
    }
  }
  console.log(
    `\n✔ Pedidos ${opciones.n}, recibidos ${borradores.length}, pasan la validación ${validos}.` +
      (validos > 0 ? ` Revísalos a mano antes de moverlos a lib/exercises/banco/: nada entra solo en el banco.` : ""),
  );
}

runScript(main);
