"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import type { RunResult } from "@/lib/pyodide";
import { usePythonRunner } from "@/lib/pyodide/use-python-runner";
import type { PublicExercise } from "@/lib/types";
import { EditorCodigo } from "./editor-codigo";
import { attemptOutput, judge, type Verdict } from "./resultado";

type Props = {
  exercise: Extract<PublicExercise, { type: "fix" }>;
  /** First unsolved exercise after this one, for the «Siguiente» link. */
  nextExerciseId: string | null;
};

/** «Arregla el bug»: edit the code, run it with Pyodide and compare with the expected output. */
export function EjercicioFix({ exercise, nextExerciseId }: Props) {
  const router = useRouter();
  const { status, run } = usePythonRunner();
  const [code, setCode] = useState(exercise.code);
  const [checking, setChecking] = useState(false);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const helpId = useId();

  const loading = status === "loading" && !checking;

  async function check() {
    setChecking(true);
    setNotice(null);
    let result: RunResult;
    try {
      result = await run(code);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "No se ha podido ejecutar el programa.");
      setChecking(false);
      return;
    }
    const outcome = judge(result, exercise.expectedOutput);
    setVerdict(outcome);
    await saveAttempt(result, outcome.kind === "passed");
    setChecking(false);
  }

  async function saveAttempt(result: RunResult, passed: boolean) {
    try {
      const response = await fetch("/api/intento", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          exerciseId: exercise.id,
          answer: code,
          output: attemptOutput(result),
          passed,
          timedOut: result.timedOut,
        }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        setNotice(`No se ha podido guardar el intento. ${body?.error ?? ""}`.trim());
        return;
      }
      if (passed) {
        // Stay on this exercise (without ?ejercicio the page would jump to the next one) and refresh the list.
        router.replace(`/alumno?ejercicio=${encodeURIComponent(exercise.id)}`, { scroll: false });
        router.refresh();
      }
    } catch {
      setNotice("No se ha podido guardar el intento: no hay conexión con el servidor.");
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <EditorCodigo
          initialCode={exercise.code}
          onChange={setCode}
          label="Código del ejercicio"
          describedBy={helpId}
        />
        <p id={helpId} className="text-xs text-zinc-500 dark:text-zinc-400">
          Cambia lo mínimo para arreglarlo. Tab sangra la línea; para salir del editor con el teclado, pulsa Esc y
          luego Tab.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-medium">Salida esperada</h3>
        <pre className="overflow-x-auto rounded-lg bg-zinc-100 p-3 font-mono text-sm dark:bg-zinc-900">
          {exercise.expectedOutput}
        </pre>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={check}
          disabled={checking || loading}
          className="rounded-lg bg-indigo-600 px-5 py-2.5 font-medium text-white hover:bg-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-60"
        >
          {checking ? "Comprobando…" : loading ? "Cargando Python…" : "Comprobar"}
        </button>
        <p role="status" className="text-sm text-zinc-500 dark:text-zinc-400">
          {loading ? "Preparando Python en tu navegador. La primera vez tarda unos segundos." : null}
        </p>
      </div>

      <div aria-live="polite" className="flex flex-col gap-3">
        {verdict && <Resultado verdict={verdict} expectedOutput={exercise.expectedOutput} nextExerciseId={nextExerciseId} />}
        {notice && (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {notice}
          </p>
        )}
      </div>
    </div>
  );
}

function Resultado({
  verdict,
  expectedOutput,
  nextExerciseId,
}: {
  verdict: Verdict;
  expectedOutput: string;
  nextExerciseId: string | null;
}) {
  switch (verdict.kind) {
    case "passed":
      return (
        <section className="rounded-lg bg-emerald-50 p-4 dark:bg-emerald-950">
          <h3 className="font-medium text-emerald-800 dark:text-emerald-300">¡Correcto!</h3>
          <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
            Tu programa imprime justo lo que se esperaba.
          </p>
          {nextExerciseId && (
            <Link
              href={`/alumno?ejercicio=${encodeURIComponent(nextExerciseId)}`}
              className="mt-3 inline-block text-sm font-medium text-indigo-700 underline-offset-4 hover:underline dark:text-indigo-300"
            >
              Siguiente ejercicio →
            </Link>
          )}
        </section>
      );
    case "wrong":
      return (
        <section className="rounded-lg bg-amber-50 p-4 dark:bg-amber-950">
          <h3 className="font-medium text-amber-800 dark:text-amber-300">Todavía no coincide</h3>
          <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
            Compara lo que imprime tu programa con lo que se esperaba.
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Salida title="Tu programa imprime" text={verdict.output} />
            <Salida title="Se esperaba" text={expectedOutput} />
          </div>
        </section>
      );
    case "error":
      return (
        <section className="rounded-lg bg-red-50 p-4 dark:bg-red-950">
          <h3 className="font-medium text-red-800 dark:text-red-300">Python ha dado un error</h3>
          <pre className="mt-2 overflow-x-auto font-mono text-sm whitespace-pre-wrap">{verdict.error}</pre>
          {verdict.output && (
            <div className="mt-3">
              <Salida title="Antes del error imprimió" text={verdict.output} />
            </div>
          )}
        </section>
      );
    case "timeout":
      return (
        <section className="rounded-lg bg-amber-50 p-4 dark:bg-amber-950">
          <h3 className="font-medium text-amber-800 dark:text-amber-300">Tu programa no termina</h3>
          <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
            Ha tardado más de 3 segundos y lo hemos parado. ¿Hay algún bucle que no acabe nunca?
          </p>
        </section>
      );
  }
}

function Salida({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <h4 className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{title}</h4>
      <pre className="overflow-x-auto rounded bg-white/70 p-2 font-mono text-sm dark:bg-black/30">
        {text === "" ? <span className="text-zinc-400 italic">(nada)</span> : text}
      </pre>
    </div>
  );
}
