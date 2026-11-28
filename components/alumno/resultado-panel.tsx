import Link from "next/link";
import type { ReactNode } from "react";
import { FOCO } from "./estilos";
import type { Verdict } from "./resultado";

type Props = {
  verdict: Verdict;
  /** Shown next to the student's output when it does not match. Omit to show only what they got. */
  expectedOutput?: string;
  nextExerciseId: string | null;
};

/** What a «Comprobar» produced, for fix and parsons. */
export function ResultadoPanel({ verdict, expectedOutput, nextExerciseId }: Props) {
  switch (verdict.kind) {
    case "passed":
      return (
        <Correcto nextExerciseId={nextExerciseId}>Tu programa imprime justo lo que se esperaba.</Correcto>
      );
    case "wrong":
      return (
        <Caja tone="amber" title="Todavía no coincide">
          <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
            Compara lo que imprime tu programa con la salida esperada.
          </p>
          <div className={`mt-3 grid gap-3 ${expectedOutput !== undefined ? "sm:grid-cols-2" : ""}`}>
            <Salida title="Tu programa imprime" text={verdict.output} />
            {expectedOutput !== undefined && <Salida title="Se esperaba" text={expectedOutput} />}
          </div>
        </Caja>
      );
    case "error":
      return (
        <Caja tone="red" title="Python ha dado un error">
          <pre className="mt-2 overflow-x-auto font-mono text-sm whitespace-pre-wrap">{verdict.error}</pre>
          {verdict.output && (
            <div className="mt-3">
              <Salida title="Antes del error imprimió" text={verdict.output} />
            </div>
          )}
        </Caja>
      );
    case "timeout":
      return (
        <Caja tone="amber" title="Tu programa no termina">
          <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
            Ha tardado más de 3 segundos y lo hemos parado. ¿Hay algún bucle que no acabe nunca?
          </p>
        </Caja>
      );
  }
}

export function Correcto({ children, nextExerciseId }: { children: ReactNode; nextExerciseId: string | null }) {
  return (
    <Caja tone="green" title="¡Correcto!">
      <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">{children}</p>
      {nextExerciseId && (
        <Link
          href={`/alumno?ejercicio=${encodeURIComponent(nextExerciseId)}`}
          className={`mt-3 inline-block rounded text-sm font-medium text-indigo-700 underline-offset-4 hover:underline dark:text-indigo-300 ${FOCO}`}
        >
          Siguiente ejercicio →
        </Link>
      )}
    </Caja>
  );
}

const TONES = {
  green: { box: "bg-emerald-50 dark:bg-emerald-950", title: "text-emerald-800 dark:text-emerald-300" },
  amber: { box: "bg-amber-50 dark:bg-amber-950", title: "text-amber-800 dark:text-amber-300" },
  red: { box: "bg-red-50 dark:bg-red-950", title: "text-red-800 dark:text-red-300" },
};

export function Caja({ tone, title, children }: { tone: keyof typeof TONES; title: string; children: ReactNode }) {
  return (
    <section className={`rounded-lg p-4 ${TONES[tone].box}`}>
      <h3 className={`font-medium ${TONES[tone].title}`}>{title}</h3>
      {children}
    </section>
  );
}

export function Salida({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <h4 className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{title}</h4>
      <pre className="overflow-x-auto rounded bg-white/70 p-2 font-mono text-sm dark:bg-black/30">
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
};

/**
 * «Comprobar», with the Pyodide loading state next to it. While it is not
 * available it uses `aria-disabled`, not `disabled`: a disabled button loses
 * the keyboard focus, and the student would be sent back to the top of the page.
 */
export function BotonComprobar({ onClick, checking, loading, disabled = false, describedBy }: BotonProps) {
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
        className={`rounded-lg bg-indigo-600 px-5 py-2.5 font-medium text-white hover:bg-indigo-500 aria-disabled:cursor-not-allowed aria-disabled:opacity-60 aria-disabled:hover:bg-indigo-600 ${FOCO}`}
      >
        {checking ? "Comprobando…" : loading ? "Cargando Python…" : "Comprobar"}
      </button>
      <p role="status" className="text-sm text-zinc-500 dark:text-zinc-400">
        {loading ? "Preparando Python en tu navegador. La primera vez tarda unos segundos." : null}
      </p>
    </div>
  );
}

export function SalidaEsperada({ text }: { text: string }) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-medium">Salida esperada</h3>
      <pre className="overflow-x-auto rounded-lg bg-zinc-100 p-3 font-mono text-sm dark:bg-zinc-900">{text}</pre>
    </div>
  );
}
