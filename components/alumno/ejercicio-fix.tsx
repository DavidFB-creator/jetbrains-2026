"use client";

import { useId, useMemo, useState } from "react";
import { useT } from "@/lib/i18n/cliente";
import { usePythonRunner } from "@/lib/pyodide/use-python-runner";
import type { PublicExercise } from "@/lib/types";
import { compararCodigo, resumenCambios } from "./cambios";
import { EditorCodigo } from "./editor-codigo";
import { FOCO } from "@/components/ui/estilos";
import { BotonComprobar, ResultadoPanel, SalidaEsperada, Tecla } from "./resultado-panel";
import { useComprobar } from "./use-comprobar";
import { useVerAlAparecer } from "./use-ver-al-aparecer";

import type { KodeePose } from "@/components/ui/kodee";

type Props = {
  exercise: Extract<PublicExercise, { type: "fix" }>;
  /** First unsolved exercise after this one, for the «Siguiente» link. */
  nextExerciseId: string | null;
  /** Kodee next to a correct answer (#197). */
  kodeeAcierto?: KodeePose;
};

/** «Arregla el bug»: edit the code, run it with Pyodide and compare with the expected output. */
export function EjercicioFix({ exercise, nextExerciseId, kodeeAcierto }: Props) {
  const t = useT();
  // Frozen at mount (#197): after a correct answer the page refreshes and this exercise already
  // counts as solved, which would turn «the first one» into an ordinary Happy.
  const [kodee] = useState(kodeeAcierto);
  const [code, setCode] = useState(exercise.code);
  // A new editor (key) with the original code: «Restaurar».
  const [version, setVersion] = useState(0);
  const { check, checking, loading, verdict, notice } = useComprobar(exercise);
  const { status } = usePythonRunner(); // the same runner useComprobar uses
  const resultRef = useVerAlAparecer<HTMLDivElement>(verdict);
  const helpId = useId();
  // «Cambia lo mínimo»: how many lines the student has touched, like an IDE's changes.
  const resumen = useMemo(() => resumenCambios(compararCodigo(exercise.code, code).total, t), [exercise.code, code, t]);

  function restaurar() {
    setCode(exercise.code);
    setVersion((current) => current + 1);
  }

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      <div className="flex flex-col gap-2">
        <EditorCodigo
          key={version}
          initialCode={exercise.code}
          onChange={setCode}
          label={t("alumno.fix.codigo")}
          describedBy={helpId}
          estadoPython={status}
          enfocar={version > 0}
          onRun={() => {
            if (!checking && !loading) void check(code);
          }}
        />
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
          {/* Only for screen readers too (#289): the user wanted it off the screen. */}
          <p className="sr-only">{t("alumno.fix.minimo")}</p>
          {/* The keys, only for screen readers (#289, like #245): on screen they were noise. */}
          <p id={helpId} className="sr-only">
            <span>
              {" "}
              <Tecla>Tab</Tecla> {t("alumno.fix.teclas.tab")} <Tecla>Esc</Tecla> {t("alumno.fix.teclas.yLuego")} <Tecla>Tab</Tecla>{" "}
              {t("alumno.fix.teclas.sale")} <Tecla>Ctrl</Tecla> + <Tecla>Enter</Tecla> {t("alumno.fix.teclas.comprueba")}
            </span>
          </p>
          {resumen && (
            <p className="flex shrink-0 items-center gap-2 text-xs text-zinc-700">
              <span className="flex items-center gap-1.5">
                <span aria-hidden className="h-3 w-0.5 rounded-full bg-blue-600" />
                {resumen}
              </span>
              <span aria-hidden className="text-zinc-500">
                ·
              </span>
              <button
                type="button"
                onClick={restaurar}
                className={`rounded font-semibold text-sky-800 underline-offset-2 hover:underline ${FOCO}`}
              >
                {t("alumno.fix.restaurar")}
              </button>
            </p>
          )}
        </div>
      </div>

      <SalidaEsperada text={exercise.expectedOutput} />
      <BotonComprobar onClick={() => check(code)} checking={checking} loading={loading} atajo />

      {/* Empty (before the first «Comprobar»), out of the flow: no gap under the button (#289). */}
      <div ref={resultRef} aria-live="polite" className="flex scroll-mb-6 flex-col gap-3 empty:absolute">
        {verdict && (
          <ResultadoPanel
            exerciseId={exercise.id}
            verdict={verdict}
            expectedOutput={exercise.expectedOutput}
            nextExerciseId={nextExerciseId}
            kodeeAcierto={kodee}
          />
        )}
        {notice && (
          <p role="alert" className="text-sm text-red-600">
            {notice}
          </p>
        )}
      </div>
    </div>
  );
}
