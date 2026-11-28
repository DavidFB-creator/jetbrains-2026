"use client";

import { useId, useState } from "react";
import type { PublicExercise } from "@/lib/types";
import { EditorCodigo } from "./editor-codigo";
import { BotonComprobar, ResultadoPanel, SalidaEsperada } from "./resultado-panel";
import { useComprobar } from "./use-comprobar";

type Props = {
  exercise: Extract<PublicExercise, { type: "fix" }>;
  /** First unsolved exercise after this one, for the «Siguiente» link. */
  nextExerciseId: string | null;
};

/** «Arregla el bug»: edit the code, run it with Pyodide and compare with the expected output. */
export function EjercicioFix({ exercise, nextExerciseId }: Props) {
  const [code, setCode] = useState(exercise.code);
  const { check, checking, loading, verdict, notice } = useComprobar(exercise);
  const helpId = useId();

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

      <SalidaEsperada text={exercise.expectedOutput} />
      <BotonComprobar onClick={() => check(code)} checking={checking} loading={loading} />

      <div aria-live="polite" className="flex flex-col gap-3">
        {verdict && (
          <ResultadoPanel verdict={verdict} expectedOutput={exercise.expectedOutput} nextExerciseId={nextExerciseId} />
        )}
        {notice && (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {notice}
          </p>
        )}
      </div>
    </div>
  );
}
