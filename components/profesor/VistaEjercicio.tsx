"use client";

import { useEffect, useRef } from "react";
import type { ExerciseView, OutputGroup } from "@/lib/clase/ejercicio";
import type { MapStudent } from "@/lib/clase/mapa";
import { useProjectorMode } from "./modo-proyector";
import { usePolling } from "./use-polling";

type NameOf = (student: MapStudent) => string;

/**
 * «¿Qué ha respondido la clase en este ejercicio?» (#154), in a <dialog>: the last answer
 * of each student grouped by what it printed. With projector mode on there are no names
 * and the correct code (or the correct prediction) is not shown, so it is not projected.
 */
export function VistaEjercicio({
  exercise,
  nameOf,
  onOpenStudent,
  onClose,
}: {
  exercise: { id: string; title: string };
  nameOf: NameOf;
  onOpenStudent: (student: MapStudent) => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const status = usePolling<ExerciseView>(`/api/clase/ejercicio/${exercise.id}`);
  const projector = useProjectorMode();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="ejercicio-titulo"
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
      className="m-0 ml-auto h-dvh max-h-dvh w-full max-w-3xl bg-transparent p-0 backdrop:bg-zinc-950/50"
    >
      <div className="flex h-full flex-col bg-zinc-50 text-zinc-950 shadow-2xl dark:bg-[#131417] dark:text-zinc-50">
        <header className="flex items-start justify-between gap-4 border-b border-zinc-300 bg-white px-6 py-5 dark:border-white/10 dark:bg-[#1b1c20]">
          <div>
            <p className="text-base font-medium text-zinc-600 dark:text-zinc-400">Lo que ha respondido la clase</p>
            <h2 id="ejercicio-titulo" className="text-3xl font-bold tracking-tight">
              {exercise.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="rounded-md bg-white px-4 py-2 text-lg font-semibold text-zinc-900 ring-1 ring-zinc-400 hover:bg-zinc-100 dark:bg-[#1b1c20] dark:text-zinc-100 dark:ring-white/20 dark:hover:bg-white/[0.06]"
          >
            Cerrar <span className="text-zinc-500 dark:text-zinc-400">(Esc)</span>
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {status.kind === "loading" ? (
            <p className="text-xl text-zinc-700 dark:text-zinc-300" role="status">
              {status.failed ? "No se ha podido cargar el ejercicio. Reintentando…" : "Cargando el ejercicio…"}
            </p>
          ) : (
            <Body view={status.data} nameOf={nameOf} projector={projector} onOpenStudent={onOpenStudent} />
          )}
        </div>
      </div>
    </dialog>
  );
}

function Body({
  view,
  nameOf,
  projector,
  onOpenStudent,
}: {
  view: ExerciseView;
  nameOf: NameOf;
  projector: boolean;
  onOpenStudent: (student: MapStudent) => void;
}) {
  const { counts } = view;
  const figures: [string, number][] = [
    ["lo han resuelto", counts.solved],
    ["trabajando", counts.in_progress],
    ["atascados", counts.stuck],
    ["sin empezar", counts.not_started],
  ];
  return (
    <div className="flex flex-col gap-6">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {figures.map(([label, value]) => (
          <div key={label} className="flex flex-col rounded-lg bg-white p-3 ring-1 ring-zinc-300 dark:bg-[#1b1c20] dark:ring-white/10">
            <dt className="order-2 text-base text-zinc-700 dark:text-zinc-300">{label}</dt>
            <dd className="order-1 text-3xl font-bold tabular-nums">{value}</dd>
          </div>
        ))}
        <div className="flex flex-col rounded-lg bg-white p-3 ring-1 ring-zinc-300 dark:bg-[#1b1c20] dark:ring-white/10">
          <dt className="order-2 text-base text-zinc-700 dark:text-zinc-300">intentos de media hasta resolverlo</dt>
          <dd className="order-1 text-3xl font-bold tabular-nums">
            {view.meanAttemptsToSolve === null ? "—" : String(view.meanAttemptsToSolve).replace(".", ",")}
          </dd>
        </div>
      </dl>

      <section aria-labelledby="ejercicio-salidas" className="flex flex-col gap-3">
        <h3 id="ejercicio-salidas" className="text-2xl font-bold">
          {view.exercise.type === "predict" ? "Qué predijeron" : "Qué imprimió su última respuesta"}
        </h3>
        {view.groups.length === 0 ? (
          <p className="text-lg text-zinc-700 dark:text-zinc-300">Nadie lo ha intentado todavía.</p>
        ) : (
          <ul className="flex flex-col gap-4">
            {view.groups.map((group) => (
              <li key={group.key}>
                <Group
                  group={group}
                  predict={view.exercise.type === "predict"}
                  nameOf={nameOf}
                  projector={projector}
                  onOpenStudent={onOpenStudent}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Group({
  group,
  predict,
  nameOf,
  projector,
  onOpenStudent,
}: {
  group: OutputGroup;
  predict: boolean;
  nameOf: NameOf;
  projector: boolean;
  onOpenStudent: (student: MapStudent) => void;
}) {
  const n = group.students.length;
  // Projected, the correct answer is not shown: its code, or the prediction itself.
  const hideCorrect = projector && group.correct;
  return (
    <article
      className={`flex flex-col gap-3 rounded-xl bg-white p-5 ring-1 dark:bg-[#1b1c20] ${group.correct ? "ring-2 ring-emerald-700 dark:ring-emerald-400" : "ring-zinc-300 dark:ring-white/10"}`}
    >
      <header className="flex flex-wrap items-center gap-3">
        <span className="text-3xl font-bold tabular-nums">{n}</span>
        <span className="text-lg text-zinc-700 dark:text-zinc-300">{n === 1 ? "alumno" : "alumnos"}</span>
        {group.correct && (
          <span className="rounded-full bg-emerald-700 px-3 py-0.5 text-base font-semibold text-white">
            <span aria-hidden>✓ </span>Salida correcta
          </span>
        )}
        {group.label && <span className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">{group.label}</span>}
      </header>

      {group.output !== null &&
        (hideCorrect && predict ? (
          <p className="text-base italic text-zinc-700 dark:text-zinc-300">La predicción correcta no se muestra en modo proyector.</p>
        ) : (
          <pre className="overflow-x-auto rounded-md bg-zinc-100 p-3 font-(family-name:--font-codigo) [font-variant-ligatures:none] text-base text-zinc-900 ring-1 ring-zinc-200 dark:bg-white/[0.06] dark:text-zinc-100 dark:ring-white/[0.07]">
            {group.output}
          </pre>
        ))}

      {group.diagnosis && (
        <p className="text-base text-zinc-800 dark:text-zinc-200">
          <span className="font-semibold">Diagnóstico más frecuente:</span> {group.diagnosis}
        </p>
      )}

      {group.example !== null &&
        (hideCorrect ? (
          <p className="text-base italic text-zinc-700 dark:text-zinc-300">El código correcto no se muestra en modo proyector.</p>
        ) : (
          <details>
            <summary className="cursor-pointer text-base font-semibold text-zinc-900 dark:text-zinc-100">Un ejemplo de código</summary>
            <pre className="mt-2 overflow-x-auto rounded-md bg-zinc-900 p-3 font-(family-name:--font-codigo) [font-variant-ligatures:none] text-base text-zinc-50 dark:bg-[#131417] dark:ring-1 dark:ring-white/10">
              {group.example}
            </pre>
          </details>
        ))}

      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-base" aria-label="Quiénes">
        {/* By the name shown: with aliases, Alumno 1, 2, 3… (the real order would hint at the names). */}
        {[...group.students]
          .sort((a, b) => nameOf(a).localeCompare(nameOf(b), "es", { numeric: true }))
          .map((student) => (
            <li key={student.id}>
              <button
                type="button"
                onClick={() => onOpenStudent(student)}
                title="Ver su ficha"
                className="rounded px-1 underline decoration-zinc-400 underline-offset-4 hover:bg-violet-50 hover:decoration-violet-700 dark:decoration-zinc-500 dark:hover:bg-violet-400/10 dark:hover:decoration-violet-400"
              >
                {nameOf(student)}
              </button>
            </li>
          ))}
      </ul>
    </article>
  );
}
