"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { RunResult } from "@/lib/pyodide";
import { formatPythonError } from "@/lib/pyodide";
import { usePythonRunner } from "@/lib/pyodide/use-python-runner";
import type { PublicExercise } from "@/lib/types";
import { saveAttempt, useAfterAttempt } from "./intento";
import { checkPrediction, explanationMessage, type RealOutput } from "./prediccion";
import { PestanaArchivo } from "./archivo";
import { CAMPO, CODIGO, FOCO, HUECO } from "@/components/ui/estilos";
import { IconoTutor } from "@/components/ui/iconos";
import { BotonComprobar, Caja, Correcto, Salida, Tecla } from "./resultado-panel";
import { onTutorMessageSent, proposeToTutor } from "./tutor-enlace";
import { useVerAlAparecer } from "./use-ver-al-aparecer";

import type { KodeePose } from "@/components/ui/kodee";

type Props = {
  exercise: Extract<PublicExercise, { type: "predict" }>;
  nextExerciseId: string | null;
  /** Kodee next to a correct answer (#197). */
  kodeeAcierto?: KodeePose;
  /** The last prediction failed and the student has not written to the Tutor since (from the server, survives a reload). */
  pendingPrediction: string | null;
};

type Checked = { passed: boolean; prediction: string };

/**
 * «Predice la salida»: the student writes what the code will print. The server
 * decides if it is right, without Pyodide; after a wrong prediction the real
 * output, run with Pyodide, is shown. Then «Comprobar» stays locked until the
 * student tells the Tutor why they think it prints that (#77): copying the real
 * output without thinking teaches nothing.
 */
export function EjercicioPredict({ exercise, nextExerciseId, pendingPrediction, kodeeAcierto }: Props) {
  // Frozen at mount (#197): after a correct answer the page refreshes and this exercise already
  // counts as solved, which would turn «the first one» into an ordinary Happy.
  const [kodee] = useState(kodeeAcierto);
  const { run } = usePythonRunner(); // also starts loading Pyodide for the real output
  const afterAttempt = useAfterAttempt(exercise.id);
  // Only the first render counts: later refreshes of the page come after this component's own checks.
  const [initialPending] = useState(pendingPrediction);
  const [prediction, setPrediction] = useState(initialPending ?? "");
  const [checking, setChecking] = useState(false);
  const [checked, setChecked] = useState<Checked | null>(
    initialPending === null ? null : { passed: false, prediction: initialPending },
  );
  const [real, setReal] = useState<RealOutput | null>(initialPending === null ? null : { kind: "running" });
  const [mustExplain, setMustExplain] = useState(initialPending !== null);
  const [notice, setNotice] = useState<string | null>(null);
  const lastCheck = useRef(0);
  const proposedFor = useRef(-1);
  const inputId = useId();
  const lockId = useId();
  const resultRef = useVerAlAparecer<HTMLDivElement>(checked);

  // Back after a reload with a wrong prediction to explain: show its real output again.
  useEffect(() => {
    if (initialPending === null) return;
    run(exercise.code).then(
      (result) => lastCheck.current === 0 && setReal({ kind: "ran", result }),
      () => lastCheck.current === 0 && setReal({ kind: "failed" }),
    );
  }, [initialPending, run, exercise.code]);

  // Once the real output is known, propose the question in the Tutor's chat.
  useEffect(() => {
    if (!mustExplain || !checked || checked.passed || !real || real.kind === "running") return;
    if (proposedFor.current === lastCheck.current) return;
    proposedFor.current = lastCheck.current;
    proposeToTutor({ exerciseId: exercise.id, text: explanationMessage(checked.prediction, real), focus: false });
  }, [mustExplain, checked, real, exercise.id]);

  // The student wrote to the Tutor: they can check again.
  useEffect(
    () =>
      onTutorMessageSent((exerciseId) => {
        if (exerciseId === exercise.id) setMustExplain(false);
      }),
    [exercise.id],
  );

  function askTutor() {
    if (!checked) return;
    proposeToTutor({ exerciseId: exercise.id, text: explanationMessage(checked.prediction, real), focus: true });
  }

  async function check() {
    if (prediction.trim() === "") {
      setNotice("Escribe qué crees que imprimirá el programa.");
      return;
    }
    const id = ++lastCheck.current;
    setChecking(true);
    setNotice(null);
    setChecked(null);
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
      setMustExplain(!saved.passed);
      afterAttempt(saved.passed);
    }
    setChecking(false);
  }

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      <div className={`overflow-hidden ${HUECO}`}>
        <PestanaArchivo detalle="Solo lectura" />
        <pre className={`overflow-x-auto p-3 text-sm sm:p-4 ${CODIGO}`}>
          <code>{exercise.code}</code>
        </pre>
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor={inputId} className="text-sm font-semibold">
          ¿Qué imprimirá? Escribe cada línea de la salida en una línea.
        </label>
        <textarea
          id={inputId}
          value={prediction}
          onChange={(event) => {
            setPrediction(event.target.value);
            if (notice) setNotice(null);
          }}
          onKeyDown={(event) => {
            // Ctrl + Enter (⌘ + Enter): check, like Run in an IDE. Enter alone is a new line.
            if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
              event.preventDefault();
              if (!checking && !mustExplain) void check();
            }
          }}
          aria-describedby={`${inputId}-atajo`}
          rows={Math.min(10, Math.max(3, prediction.split("\n").length + 1))}
          spellCheck={false}
          className={`${CAMPO} p-3 text-sm ${CODIGO}`}
        />
        <p id={`${inputId}-atajo`} className="hidden text-xs text-zinc-600 sm:block dark:text-zinc-400">
          <Tecla>Ctrl</Tecla> + <Tecla>Enter</Tecla> comprueba.
        </p>
      </div>

      {/* The server checks the prediction: Comprobar never waits for Pyodide. */}
      <BotonComprobar
        onClick={check}
        checking={checking}
        loading={false}
        disabled={mustExplain}
        describedBy={mustExplain ? lockId : undefined}
        atajo
      />
      {mustExplain && (
        <p id={lockId} className="-mt-3 text-sm text-zinc-600 dark:text-zinc-400">
          Para volver a comprobar, primero cuéntale al Tutor por qué crees que sale esto.
        </p>
      )}

      <div ref={resultRef} aria-live="polite" className="flex scroll-mb-6 flex-col gap-3">
        {checked &&
          (checked.passed ? (
            <Correcto nextExerciseId={nextExerciseId} semilla={exercise.id} kodee={kodee}>
              Has acertado lo que imprime el programa.
            </Correcto>
          ) : real?.kind === "failed" ? (
            <Caja tone="amber" title="No es lo que imprime" kodee="sentado">
              <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
                No se ha podido ejecutar el programa en tu navegador, así que no puedo enseñarte lo que imprime. Síguelo
                línea a línea y apunta qué imprime cada vez que pasa por un print.
              </p>
              <div className="mt-3 grid gap-3">
                <Salida title="Tu predicción" text={checked.prediction} />
              </div>
              <Explicar mustExplain={mustExplain} onAsk={askTutor} />
            </Caja>
          ) : (
            <Caja tone="amber" title="No es lo que imprime" kodee="sentado">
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
              <Explicar mustExplain={mustExplain} onAsk={askTutor} />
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

/** After a wrong prediction: ask why, in the Tutor's chat, before checking again. */
function Explicar({ mustExplain, onAsk }: { mustExplain: boolean; onAsk: () => void }) {
  if (!mustExplain) {
    return (
      <p className="mt-3 text-sm text-zinc-700 dark:text-zinc-300">
        Cuando lo tengas claro, cambia tu predicción y vuelve a comprobar.
      </p>
    );
  }
  return (
    <div className="mt-3 flex flex-col gap-2 border-t border-amber-300/70 pt-3 dark:border-amber-400/25">
      <p className="font-semibold text-amber-900 dark:text-amber-200">¿Por qué crees que sale esto?</p>
      <p className="text-sm text-zinc-700 dark:text-zinc-300">
        Cuéntaselo al Tutor. En el chat tienes una pregunta preparada con lo que esperabas y lo que sale: cámbiala si
        quieres y envíala. Después podrás volver a comprobar.
      </p>
      <button
        type="button"
        onClick={onAsk}
        className={`inline-flex items-center gap-2 self-start rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-sm font-semibold text-amber-900 transition-colors hover:bg-amber-100 dark:border-amber-400/40 dark:bg-transparent dark:text-amber-200 dark:hover:bg-amber-400/15 ${FOCO}`}
      >
        <IconoTutor className="size-4" />
        Escribir al Tutor
      </button>
    </div>
  );
}

function realOutput(result: RunResult): string {
  if (result.timedOut) return "(el programa no termina)";
  return result.error ? `${result.output}${formatPythonError(result.error)}` : result.output;
}
