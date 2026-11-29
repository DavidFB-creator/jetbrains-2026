import Link from "next/link";
import type { ReactNode } from "react";
import { CargandoEnlace } from "@/components/ui/cargando-enlace";
import { APARECE, BOTON_PRIMARIO, CODIGO, FOCO, HUECO } from "@/components/ui/estilos";
import { IconoAviso, IconoCheck, IconoError, IconoFlecha, IconoPlay, IconoReloj } from "@/components/ui/iconos";
import { Kodee, type KodeePose } from "@/components/ui/kodee";
import { AnimoEjercicio } from "./animo";
import { compararLineas, type Verdict } from "./resultado";

type Props = {
  exerciseId: string;
  verdict: Verdict;
  /** Compared line by line with the student's output when it does not match. */
  expectedOutput: string;
  nextExerciseId: string | null;
  /** Kodee next to a correct answer (#197): Happy, or the first one, half of them, all of them. */
  kodeeAcierto?: KodeePose;
};

/** What a «Comprobar» produced, for fix and parsons. */
export function ResultadoPanel({ exerciseId, verdict, expectedOutput, nextExerciseId, kodeeAcierto }: Props) {
  switch (verdict.kind) {
    case "passed":
      return (
        <Correcto nextExerciseId={nextExerciseId} semilla={exerciseId} kodee={kodeeAcierto}>
          Tu programa imprime justo lo que se esperaba.
        </Correcto>
      );
    case "wrong":
      return (
        <Caja tone="amber" title="Todavía no coincide" kodee="sentado">
          <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
            Mira la primera línea marcada: ahí empiezan a ser distintas. ¿Por qué crees que pasa?
          </p>
          <Comparacion output={verdict.output} expected={expectedOutput} />
        </Caja>
      );
    case "error":
      return (
        <Caja tone="red" title="Python ha dado un error" kodee="sentado">
          <pre className={`mt-2 overflow-x-auto text-sm whitespace-pre-wrap ${CODIGO}`}>{verdict.error}</pre>
          {verdict.output && (
            <div className="mt-3">
              <Salida title="Antes del error imprimió" text={verdict.output} />
            </div>
          )}
        </Caja>
      );
    case "timeout":
      return (
        <Caja tone="amber" title="Tu programa no termina" icon={IconoReloj} kodee="sentado">
          <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
            Ha tardado más de 3 segundos y lo hemos parado. ¿Hay algún bucle que no acabe nunca?
          </p>
        </Caja>
      );
  }
}

/**
 * The output next to the expected one, line by line, like a diff: the lines
 * that differ are marked, so the student sees where it goes wrong instead of
 * comparing two blocks by eye. A real table, so screen readers read it row by row.
 */
function Comparacion({ output, expected }: { output: string; expected: string }) {
  const lineas = compararLineas(output, expected);
  const primera = lineas.findIndex((linea) => !linea.igual);
  return (
    <div className="mt-3 overflow-x-auto rounded-md border border-black/5 bg-white/80 dark:border-white/10 dark:bg-black/30">
      <table className={`w-full border-collapse text-left text-sm ${CODIGO}`}>
        <caption className="sr-only">Tu salida comparada con la esperada, línea a línea</caption>
        <thead>
          <tr className="border-b border-black/5 text-xs text-zinc-700 dark:border-white/10 dark:text-zinc-300">
            <th scope="col" className="w-10 px-2 py-1.5 text-right font-semibold">
              <span aria-hidden>#</span>
              <span className="sr-only">Línea</span>
            </th>
            <th scope="col" className="px-2 py-1.5 font-semibold">
              Tu programa
            </th>
            <th scope="col" className="px-2 py-1.5 font-semibold">
              Se esperaba
            </th>
            <th scope="col" className="w-8 px-2 py-1.5">
              <span className="sr-only">¿Igual?</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {lineas.map((linea, index) => (
            <tr
              key={linea.numero}
              className={
                linea.igual
                  ? ""
                  : index === primera
                    ? "bg-amber-200/60 dark:bg-amber-400/20"
                    : "bg-amber-100/60 dark:bg-amber-400/10"
              }
            >
              <td className="px-2 py-0.5 text-right text-zinc-600 tabular-nums dark:text-zinc-300">{linea.numero}</td>
              <td className="px-2 py-0.5 whitespace-pre">{linea.tuya ?? <Nada />}</td>
              <td className="px-2 py-0.5 whitespace-pre">{linea.esperada ?? <Nada />}</td>
              <td className="px-2 py-0.5 text-center">
                {linea.igual ? (
                  <IconoCheck className="inline size-3.5 text-emerald-700 dark:text-emerald-400" />
                ) : (
                  <span aria-hidden className="font-bold text-amber-800 dark:text-amber-300">
                    ≠
                  </span>
                )}
                <span className="sr-only">
                  {linea.igual ? "igual" : linea.tuya === null ? "falta" : linea.esperada === null ? "sobra" : "distinta"}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Nada() {
  return <span className="text-zinc-600 italic dark:text-zinc-400">(nada)</span>;
}

const FRASES_ACIERTO = ["¡Correcto!", "¡Eso es!", "¡Bien visto!", "¡Clavado!", "¡Perfecto!"];

/** The same phrase for the same exercise (no randomness: it renders the same every time). */
function fraseAcierto(semilla: string): string {
  let hash = 0;
  for (const char of semilla) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return FRASES_ACIERTO[hash % FRASES_ACIERTO.length];
}

/**
 * Solved: the reward moment, a radar ping from the check, and the next exercise one click away.
 * Below, «¿Cómo te ha ido con este ejercicio?» (#237): only here, once it is solved.
 */
export function Correcto({
  children,
  nextExerciseId,
  semilla,
  kodee = "contento",
}: {
  children: ReactNode;
  nextExerciseId: string | null;
  /** The exercise id: picks the celebration phrase. */
  semilla: string;
  /** Kodee keeps the student company (#197): Happy unless it is the first one, half or all of them. */
  kodee?: KodeePose;
}) {
  return (
    <Caja tone="green" title={fraseAcierto(semilla)} ping kodee={kodee}>
      <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">{children}</p>
      {nextExerciseId && (
        <Link
          href={`/alumno?ejercicio=${encodeURIComponent(nextExerciseId)}`}
          className={`mt-3 inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 ${FOCO}`}
        >
          Siguiente ejercicio
          <IconoFlecha className="size-4" />
          <CargandoEnlace />
        </Link>
      )}
      <AnimoEjercicio exerciseId={semilla} />
    </Caja>
  );
}

type Icon = (props: { className?: string }) => ReactNode;

const TONES: Record<"green" | "amber" | "red", { box: string; title: string; icon: string; Icon: Icon }> = {
  green: {
    box: "border-emerald-300/70 bg-emerald-50 dark:border-emerald-400/25 dark:bg-emerald-400/[0.08]",
    title: "text-emerald-900 dark:text-emerald-200",
    icon: "text-emerald-700 dark:text-emerald-400",
    Icon: IconoCheck,
  },
  amber: {
    box: "border-amber-300/70 bg-amber-50 dark:border-amber-400/25 dark:bg-amber-400/[0.08]",
    title: "text-amber-900 dark:text-amber-200",
    icon: "text-amber-700 dark:text-amber-400",
    Icon: IconoAviso,
  },
  red: {
    box: "border-red-300/70 bg-red-50 dark:border-red-400/25 dark:bg-red-400/[0.08]",
    title: "text-red-900 dark:text-red-200",
    icon: "text-red-700 dark:text-red-400",
    Icon: IconoError,
  },
};

/** A verdict: a tinted box with an icon next to its title. It fades in (not with reduced motion). */
export function Caja({
  tone,
  title,
  icon,
  ping = false,
  kodee,
  children,
}: {
  tone: keyof typeof TONES;
  title: string;
  icon?: Icon;
  /** A radar ping (one ring that grows and fades, once) from the icon. Not with reduced motion. */
  ping?: boolean;
  /** Kodee on the right (#197): decorative, the title already says what happened. */
  kodee?: KodeePose;
  children: ReactNode;
}) {
  const Icon = icon ?? TONES[tone].Icon;
  return (
    <section className={`rounded-lg border p-4 ${APARECE} ${TONES[tone].box}`}>
      <div className="flex items-start gap-2.5">
        <span className="relative mt-0.5 shrink-0">
          <Icon className={`size-5 ${TONES[tone].icon}`} />
          {ping && (
            <span
              aria-hidden
              className="absolute inset-0 scale-[2.6] rounded-full border-2 border-emerald-500 opacity-0 transition duration-1000 ease-out starting:scale-50 starting:opacity-90 motion-reduce:hidden"
            />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className={`font-semibold ${TONES[tone].title}`}>{title}</h3>
          {children}
        </div>
        {kodee && <Kodee pose={kodee} size="sm" className="-my-1" />}
      </div>
    </section>
  );
}

export function Salida({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <h4 className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">{title}</h4>
      <pre
        className={`overflow-x-auto rounded-md border border-black/5 bg-white/80 p-3 text-sm dark:border-white/10 dark:bg-black/30 ${CODIGO}`}
      >
        {text === "" ? <span className="text-zinc-500 italic dark:text-zinc-400">(nada)</span> : text}
      </pre>
    </div>
  );
}

type BotonProps = {
  onClick: () => void;
  checking: boolean;
  loading: boolean;
  disabled?: boolean;
  /** Id of the text that says why the button is not available. */
  describedBy?: string;
  /** The exercise also checks with Ctrl + Enter: say so on the button. */
  atajo?: boolean;
};

/**
 * «Comprobar», with the Pyodide loading state next to it. While it is not
 * available it uses `aria-disabled`, not `disabled`: a disabled button loses
 * the keyboard focus, and the student would be sent back to the top of the page.
 */
export function BotonComprobar({ onClick, checking, loading, disabled = false, describedBy, atajo = false }: BotonProps) {
  const unavailable = checking || loading || disabled;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={() => {
          if (!unavailable) onClick();
        }}
        aria-disabled={unavailable}
        aria-describedby={describedBy}
        aria-keyshortcuts={atajo ? "Control+Enter Meta+Enter" : undefined}
        className={`${BOTON_PRIMARIO} px-5 py-2.5 text-base`}
      >
        {!checking && !loading && <IconoPlay className="size-4" />}
        {checking ? "Comprobando…" : loading ? "Cargando Python…" : "Comprobar"}
        {atajo && !checking && !loading && (
          <kbd
            aria-hidden
            className="ml-1 hidden rounded border border-white/30 bg-white/10 px-1.5 py-0.5 font-sans text-[11px] font-semibold sm:inline-block"
          >
            Ctrl ↵
          </kbd>
        )}
      </button>
      <p role="status" className="text-sm text-zinc-600 dark:text-zinc-400">
        {loading ? "Preparando Python en tu navegador. La primera vez tarda unos segundos." : null}
      </p>
    </div>
  );
}

/** A key, as written in the help texts. */
export function Tecla({ children }: { children: ReactNode }) {
  return (
    <kbd className="rounded border border-zinc-300 bg-white px-1 py-px font-sans text-[11px] font-semibold text-zinc-700 dark:border-white/15 dark:bg-white/[0.06] dark:text-zinc-300">
      {children}
    </kbd>
  );
}

export function SalidaEsperada({ text }: { text: string }) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Salida esperada</h3>
      <pre className={`overflow-x-auto p-3 text-sm max-sm:leading-[1.15rem] sm:p-4 ${HUECO} ${CODIGO}`}>{text}</pre>
    </div>
  );
}
