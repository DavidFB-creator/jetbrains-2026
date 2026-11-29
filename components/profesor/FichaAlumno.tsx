"use client";

import { useEffect, useRef } from "react";
import { Kodee } from "@/components/ui/kodee";
import { MOODS } from "@/lib/clase/animo";
import type { FileExercise, FileMood, StudentFile } from "@/lib/clase/ficha";
import type { CellState } from "@/lib/types";
import { hideName } from "./alias";
import { FamiliaAlumno } from "./FamiliaAlumno";
import { formatClock } from "./LoHeExplicado";
import { useStudentName } from "./modo-proyector";
import { usePolling } from "./use-polling";

/** Hides the real name in free text (evidence, messages) when projector mode is on. */
type Clean = (text: string) => string;

const STATE_LABEL: Record<CellState, { label: string; className: string }> = {
  solved: { label: "Resuelto", className: "bg-emerald-700 text-white" },
  in_progress: { label: "Trabajando", className: "bg-amber-300 text-zinc-950" },
  stuck: { label: "Atascado", className: "bg-red-700 text-white" },
  not_started: { label: "Sin empezar", className: "bg-zinc-200 text-zinc-800 dark:bg-white/10 dark:text-zinc-200" },
};

const SOURCE_LABEL = { attempt: "tras un intento", tutor: "tras hablar con el Tutor" } as const;

/**
 * One student's file in a side <dialog>: state of each exercise and how their
 * diagnosis evolved turn by turn. Esc (native) or «Cerrar» closes it.
 */
export function FichaAlumno({ student, onClose }: { student: { id: string; name: string }; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const status = usePolling<StudentFile>(`/api/clase/alumno/${student.id}`);
  const nameOf = useStudentName([student.id]);
  const shown = nameOf(student);
  const clean: Clean = (text) => (shown === student.name ? text : hideName(text, student.name, shown));

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="ficha-titulo"
      // Click on the backdrop (the dialog itself, outside the panel) closes it too.
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
      className="m-0 ml-auto h-dvh max-h-dvh w-full max-w-3xl bg-transparent p-0 backdrop:bg-zinc-950/50"
    >
      <div className="flex h-full flex-col bg-zinc-50 text-zinc-950 shadow-2xl dark:bg-[#131417] dark:text-zinc-50">
        <header className="flex items-start justify-between gap-4 border-b border-zinc-300 bg-white px-6 py-5 dark:border-white/10 dark:bg-[#1b1c20]">
          <div>
            <p className="text-base font-medium text-zinc-600 dark:text-zinc-400">Ficha del alumno</p>
            <h2 id="ficha-titulo" className="text-3xl font-bold tracking-tight">
              {shown}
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

        <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-6 py-5">
          {/* The family's link (#199): inside the file, so the projected panel stays as it is (#172). */}
          <FamiliaAlumno student={student} />
          {status.kind === "loading" ? (
            <p className="text-xl text-zinc-700 dark:text-zinc-300" role="status">
              {status.failed ? "No se ha podido cargar la ficha. Reintentando…" : "Cargando la ficha…"}
            </p>
          ) : (
            <FileBody file={status.data} clean={clean} />
          )}
        </div>
      </div>
    </dialog>
  );
}

function FileBody({ file, clean }: { file: StudentFile; clean: Clean }) {
  const active = file.exercises.filter((e) => e.attempts > 0 || e.diagnoses.length > 0 || e.messages.length > 0);
  const untouched = file.exercises.filter((e) => !active.includes(e));
  return (
    <div className="flex flex-col gap-5">
      {file.moods && file.moods.length > 0 && <MoodHistory moods={file.moods} clean={clean} />}
      {active.length === 0 && (
        <p className="text-xl text-zinc-700 dark:text-zinc-300">Todavía no ha empezado ningún ejercicio.</p>
      )}
      {active.map((exercise) => (
        <ExerciseCard key={exercise.id} exercise={exercise} clean={clean} />
      ))}
      {untouched.length > 0 && (
        <p className="text-lg text-zinc-700 dark:text-zinc-300">
          <span className="font-semibold text-zinc-900 dark:text-zinc-100">Sin empezar:</span> {untouched.map((e) => e.title).join(", ")}
        </p>
      )}
    </div>
  );
}

function ExerciseCard({ exercise, clean }: { exercise: FileExercise; clean: Clean }) {
  const state = STATE_LABEL[exercise.state];
  return (
    <article className="flex flex-col gap-4 rounded-xl bg-white p-5 ring-1 ring-zinc-300 dark:bg-[#1b1c20] dark:ring-white/10">
      <header className="flex flex-wrap items-center gap-3">
        <h3 className="text-2xl font-bold">{exercise.title}</h3>
        <span className={`rounded-full px-3 py-0.5 text-base font-semibold ${state.className}`}>{state.label}</span>
        <span className="text-base text-zinc-700 tabular-nums dark:text-zinc-300">
          {exercise.attempts} {exercise.attempts === 1 ? "intento" : "intentos"}
        </span>
      </header>

      {exercise.solvedAfterExplanation && (
        <p className="rounded-lg bg-emerald-50 p-3 text-lg text-emerald-950 ring-1 ring-emerald-200 dark:bg-emerald-400/10 dark:text-emerald-100 dark:ring-emerald-400/30">
          Lo resolvió después de que explicaras a la clase «{exercise.solvedAfterExplanation.name}» a las{" "}
          {formatClock(exercise.solvedAfterExplanation.explainedAt)}.
        </p>
      )}

      {exercise.diagnoses.length > 0 && (
        <section>
          <h4 className="mb-2 text-lg font-semibold">Cómo ha evolucionado el diagnóstico</h4>
          <ol className="flex flex-col gap-2">
            {exercise.diagnoses.map((d, i) => (
              <li key={i} className="flex gap-3">
                <span
                  aria-hidden
                  className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet-700 text-sm font-bold text-white"
                >
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1 rounded-lg bg-violet-50 p-3 ring-1 ring-violet-200 dark:bg-violet-400/10 dark:ring-violet-400/30">
                  <p className="text-lg">
                    <span className="font-semibold">{d.name}</span>{" "}
                    <span className="tabular-nums text-zinc-700 dark:text-zinc-300">· confianza {Math.round(d.confidence * 100)} %</span>{" "}
                    <span className="text-base text-violet-800 dark:text-violet-300">· {SOURCE_LABEL[d.source]}</span>
                  </p>
                  <p className="text-base text-zinc-800 dark:text-zinc-200">{clean(d.evidence)}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {exercise.lastAnswer !== null && (
        <section>
          <h4 className="mb-1 text-lg font-semibold">Su última respuesta</h4>
          <pre className="overflow-x-auto rounded-md bg-zinc-900 p-3 font-(family-name:--font-codigo) [font-variant-ligatures:none] text-base text-zinc-50 dark:bg-[#131417] dark:ring-1 dark:ring-white/10">
            {exercise.lastAnswer || "(vacía)"}
          </pre>
        </section>
      )}

      {exercise.messages.length > 0 && (
        <details>
          <summary className="cursor-pointer text-lg font-semibold">
            Conversación con el Tutor (últimos {exercise.messages.length} mensajes)
          </summary>
          <ul className="mt-2 flex flex-col gap-2">
            {exercise.messages.map((m, i) => (
              <li
                key={i}
                className={`rounded-lg p-3 text-base ${m.role === "student" ? "bg-zinc-100 dark:bg-white/[0.06]" : "bg-sky-50 ring-1 ring-sky-200 dark:bg-sky-400/10 dark:ring-sky-400/30"}`}
              >
                <span className="font-semibold">{m.role === "student" ? "Alumno" : "Tutor"}:</span> {clean(m.text)}
              </li>
            ))}
          </ul>
        </details>
      )}
    </article>
  );
}

/** «Hoy, 10:42» or «lun 30/11, 10:42». */
function moodWhen(iso: string): string {
  const date = new Date(iso);
  const time = formatClock(iso);
  if (date.toDateString() === new Date().toDateString()) return `Hoy, ${time}`;
  return `${date.toLocaleDateString("es-ES", { weekday: "short", day: "2-digit", month: "2-digit" })}, ${time}`;
}

/** «¿Cómo te ha ido?» (#218, #237): their latest answers and after which exercise. Never a score. */
function MoodHistory({ moods, clean }: { moods: FileMood[]; clean: Clean }) {
  return (
    <section aria-labelledby="ficha-animo-titulo" className="rounded-xl bg-white p-5 ring-1 ring-zinc-300 dark:bg-[#1b1c20] dark:ring-white/10">
      <h3 id="ficha-animo-titulo" className="mb-3 text-2xl font-bold">
        Cómo dice que le ha ido
      </h3>
      <ul className="flex flex-col gap-3">
        {moods.map((m, i) => (
          <li key={i} className="flex items-center gap-3">
            <Kodee pose={MOODS[m.mood].pose} size="sm" />
            <div className="min-w-0">
              <p className="text-lg">
                <span className="font-semibold">{MOODS[m.mood].label}</span>
                {m.exercise && <span className="text-zinc-800 dark:text-zinc-200"> tras «{m.exercise}»</span>}{" "}
                <span className="text-base text-zinc-600 dark:text-zinc-400">· {moodWhen(String(m.createdAt))}</span>
              </p>
              {m.note && <p className="text-base text-zinc-800 dark:text-zinc-200">«{clean(m.note)}»</p>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
