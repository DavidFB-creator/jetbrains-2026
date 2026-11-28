"use client";

import { useId, useRef, useState } from "react";
import type { RunResult } from "@/lib/pyodide";
import { formatPythonError } from "@/lib/pyodide";
import { usePythonRunner } from "@/lib/pyodide/use-python-runner";
import type { PublicExercise } from "@/lib/types";
import { saveAttempt, useAfterAttempt } from "./intento";
import { checkPrediction, type RealOutput } from "./prediccion";
import { BotonComprobar, Caja, Correcto, Salida } from "./resultado-panel";

type Props = {
  exercise: Extract<PublicExercise, { type: "predict" }>;
  nextExerciseId: string | null;
};

type Checked = { passed: boolean; prediction: string };

/**
 * «Predice la salida»: the student writes what the code will print. The server
 * decides if it is right, without Pyodide; after a wrong prediction the real
 * output, run with Pyodide, is shown.
 */
export function EjercicioPredict({ exercise, nextExerciseId }: Props) {
  const { run } = usePythonRunner(); // also starts loading Pyodide for the real output
  const afterAttempt = useAfterAttempt(exercise.id);
  const [prediction, setPrediction] = useState("");
  const [checking, setChecking] = useState(false);
  const [checked, setChecked] = useState<Checked | null>(null);
  const [real, setReal] = useState<RealOutput | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const lastCheck = useRef(0);
  const inputId = useId();

  async function check() {
    if (prediction.trim() === "") {
      setNotice("Escribe qué crees que imprimirá el programa.");
      return;
    }
    const id = ++lastCheck.current;
    setChecking(true);
    setNotice(null);
    const saved = await checkPrediction(
      { exerciseId: exercise.id, prediction },
      {
        run: () => run(exercise.code),
        save: saveAttempt,
        // Only the latest «Comprobar» shows its run.
        onRealOutput: (output) => {
          if (lastCheck.current === id) setReal(output);
        },
      },
    );
    if (!saved.ok) {
      setNotice(saved.error);
    } else {
      setChecked({ passed: saved.passed, prediction });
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

      {/* The server checks the prediction: Comprobar never waits for Pyodide. */}
      <BotonComprobar onClick={check} checking={checking} loading={false} />

      <div aria-live="polite" className="flex flex-col gap-3">
        {checked &&
          (checked.passed ? (
            <Correcto nextExerciseId={nextExerciseId}>Has acertado lo que imprime el programa.</Correcto>
          ) : real?.kind === "failed" ? (
            <Caja tone="amber" title="No es lo que imprime">
              <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
                No se ha podido ejecutar el programa en tu navegador, así que no puedo enseñarte lo que imprime. Síguelo
                línea a línea y apunta qué imprime cada vez que pasa por un print.
              </p>
              <div className="mt-3 grid gap-3">
                <Salida title="Tu predicción" text={checked.prediction} />
              </div>
            </Caja>
          ) : (
            <Caja tone="amber" title="No es lo que imprime">
              <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
                Compara tu predicción con lo que ha impreso el programa al ejecutarlo. ¿En qué línea empiezan a
                diferenciarse?
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Salida title="Tu predicción" text={checked.prediction} />
                {real?.kind === "ran" ? (
                  <Salida title="Salida real" text={realOutput(real.result)} />
                ) : (
                  <p className="text-sm text-zinc-500 dark:text-zinc-400">
                    Ejecutando el programa en tu navegador para enseñarte lo que imprime…
                  </p>
                )}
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
