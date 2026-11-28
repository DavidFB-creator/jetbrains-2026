"use client";

import { useId, useState } from "react";
import type { RunResult } from "@/lib/pyodide";
import { formatPythonError } from "@/lib/pyodide";
import { usePythonRunner } from "@/lib/pyodide/use-python-runner";
import type { PublicExercise } from "@/lib/types";
import { saveAttempt, useAfterAttempt } from "./intento";
import { attemptOutput } from "./resultado";
import { BotonComprobar, Caja, Correcto, Salida } from "./resultado-panel";

type Props = {
  exercise: Extract<PublicExercise, { type: "predict" }>;
  nextExerciseId: string | null;
};

type Checked = { passed: boolean; prediction: string; result: RunResult };

/**
 * «Predice la salida»: the student writes what the code will print. The server
 * decides if it is right; then the real output, run with Pyodide, is shown.
 */
export function EjercicioPredict({ exercise, nextExerciseId }: Props) {
  const { status, run } = usePythonRunner();
  const afterAttempt = useAfterAttempt(exercise.id);
  const [prediction, setPrediction] = useState("");
  const [checking, setChecking] = useState(false);
  const [checked, setChecked] = useState<Checked | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const inputId = useId();

  async function check() {
    if (prediction.trim() === "") {
      setNotice("Escribe qué crees que imprimirá el programa.");
      return;
    }
    setChecking(true);
    setNotice(null);
    let result: RunResult;
    try {
      result = await run(exercise.code);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "No se ha podido ejecutar el programa.");
      setChecking(false);
      return;
    }
    const saved = await saveAttempt({
      exerciseId: exercise.id,
      answer: prediction,
      output: attemptOutput(result),
      passed: false, // in predict the server decides
      timedOut: result.timedOut,
    });
    if (!saved.ok) {
      setNotice(saved.error);
    } else {
      setChecked({ passed: saved.passed, prediction, result });
      afterAttempt(saved.passed);
    }
    setChecking(false);
  }

  return (
    <div className="flex flex-col gap-5">
      <pre className="overflow-x-auto rounded-lg bg-zinc-100 p-4 font-mono text-sm dark:bg-zinc-900">
        <code>{exercise.code}</code>
      </pre>

      <div className="flex flex-col gap-2">
        <label htmlFor={inputId} className="text-sm font-medium">
          ¿Qué imprimirá? Escribe cada línea de la salida en una línea.
        </label>
        <textarea
          id={inputId}
          value={prediction}
          onChange={(event) => {
            setPrediction(event.target.value);
            if (notice) setNotice(null);
          }}
          rows={Math.min(10, Math.max(3, prediction.split("\n").length + 1))}
          spellCheck={false}
          className="rounded-lg border border-zinc-300 bg-white p-3 font-mono text-sm text-zinc-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        />
      </div>

      <BotonComprobar onClick={check} checking={checking} loading={status === "loading" && !checking} />

      <div aria-live="polite" className="flex flex-col gap-3">
        {checked &&
          (checked.passed ? (
            <Correcto nextExerciseId={nextExerciseId}>Has acertado lo que imprime el programa.</Correcto>
          ) : (
            <Caja tone="amber" title="No es lo que imprime">
              <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
                Compara tu predicción con lo que ha impreso el programa al ejecutarlo. ¿En qué línea empiezan a
                diferenciarse?
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Salida title="Tu predicción" text={checked.prediction} />
                <Salida title="Salida real" text={realOutput(checked.result)} />
              </div>
            </Caja>
          ))}
        {notice && (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {notice}
          </p>
        )}
      </div>
    </div>
  );
}

function realOutput(result: RunResult): string {
  if (result.timedOut) return "(el programa no termina)";
  return result.error ? `${result.output}${formatPythonError(result.error)}` : result.output;
}
