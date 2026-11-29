"use client";

import { TextoConCodigo } from "@/components/ui/texto-con-codigo";
import { BOTON_SECUNDARIO, ETIQUETA, ISLA, TONO } from "@/components/ui/estilos";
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
import { useIdioma, useT } from "@/lib/i18n/cliente";
import { LOCALE, type Idioma } from "@/lib/i18n/idiomas";
import type { Clave, T } from "@/lib/i18n/tipos";

/** Hides the real name in free text (evidence, messages) when projector mode is on. */
type Clean = (text: string) => string;

const STATE_LABEL: Record<CellState, { label: Clave; className: string }> = {
  solved: { label: "profesor.mapa.estado.solved", className: TONO.exito },
  in_progress: { label: "profesor.mapa.estado.in_progress", className: TONO.aviso },
  stuck: { label: "profesor.mapa.estado.stuck", className: TONO.peligro },
  not_started: { label: "profesor.mapa.estado.not_started", className: TONO.neutro },
};

const SOURCE_LABEL = { attempt: "profesor.ficha.trasIntento", tutor: "profesor.ficha.trasTutor" } as const;

/**
 * One student's file in a side <dialog>: state of each exercise and how their
 * diagnosis evolved turn by turn. Esc (native) or «Cerrar» closes it.
 */
export function FichaAlumno({ student, onClose }: { student: { id: string; name: string }; onClose: () => void }) {
  const t = useT();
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
      <div className="flex h-full flex-col bg-zinc-50 text-zinc-950 shadow-2xl">
        <header className="flex items-start justify-between gap-4 border-b border-zinc-300 bg-white px-6 py-5">
          <div>
            <p className="text-base font-medium text-zinc-600">{t("profesor.ficha.titulo")}</p>
            <h2 id="ficha-titulo" className="text-3xl font-bold tracking-tight">
              {shown}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className={`${BOTON_SECUNDARIO} px-3 py-1.5 text-base`}
          >
            {t("profesor.comun.cerrar")} <span className="text-zinc-500">(Esc)</span>
          </button>
        </header>

        <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-6 py-5">
          {/* The family's link (#199): inside the file, so the projected panel stays as it is (#172). */}
          <FamiliaAlumno student={student} />
          {status.kind === "loading" ? (
            <p className="text-xl text-zinc-700" role="status">
              {status.failed ? t("profesor.ficha.falloCarga") : t("profesor.ficha.cargando")}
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
  const t = useT();
  const active = file.exercises.filter((e) => e.attempts > 0 || e.diagnoses.length > 0 || e.messages.length > 0);
  const untouched = file.exercises.filter((e) => !active.includes(e));
  return (
    <div className="flex flex-col gap-5">
      {file.moods && file.moods.length > 0 && <MoodHistory moods={file.moods} clean={clean} />}
      {active.length === 0 && (
        <p className="text-xl text-zinc-700">{t("profesor.ficha.sinEmpezarNinguno")}</p>
      )}
      {active.map((exercise) => (
        <ExerciseCard key={exercise.id} exercise={exercise} clean={clean} />
      ))}
      {untouched.length > 0 && (
        <p className="text-lg text-zinc-700">
          <span className="font-semibold text-zinc-900">{t("profesor.ficha.sinEmpezar")}</span> {untouched.map((e) => e.title).join(", ")}
        </p>
      )}
    </div>
  );
}

function ExerciseCard({ exercise, clean }: { exercise: FileExercise; clean: Clean }) {
  const { idioma, t } = useIdioma();
  const state = STATE_LABEL[exercise.state];
  return (
    <article className={`flex flex-col gap-4 ${ISLA} p-5`}>
      <header className="flex flex-wrap items-center gap-3">
        <h3 className="text-2xl font-bold">{exercise.title}</h3>
        <span className={`${ETIQUETA} text-sm ${state.className}`}>{t(state.label)}</span>
        <span className="text-base text-zinc-700 tabular-nums">
          {exercise.attempts} {t(exercise.attempts === 1 ? "profesor.mapa.intentoUno" : "profesor.mapa.intentos")}
        </span>
      </header>

      {exercise.solvedAfterExplanation && (
        <p className="rounded-lg bg-emerald-50 p-3 text-lg text-emerald-950 ring-1 ring-emerald-200">
          {t("profesor.ficha.trasExplicar", {
            nombre: exercise.solvedAfterExplanation.name,
            hora: formatClock(exercise.solvedAfterExplanation.explainedAt, idioma),
          })}
        </p>
      )}

      {exercise.diagnoses.length > 0 && (
        <section>
          <h4 className="mb-2 text-lg font-semibold">{t("profesor.ficha.evolucion")}</h4>
          <ol className="flex flex-col gap-2">
            {exercise.diagnoses.map((d, i) => (
              <li key={i} className="flex gap-3">
                <span
                  aria-hidden
                  className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sky-700 text-sm font-bold text-white"
                >
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1 rounded-lg bg-sky-50 p-3 ring-1 ring-sky-200">
                  <p className="text-lg">
                    <span className="font-semibold">
                      <TextoConCodigo>{d.name}</TextoConCodigo>
                    </span>{" "}
                    <span className="tabular-nums text-zinc-700">{t("profesor.ficha.confianza", { pct: Math.round(d.confidence * 100) })}</span>{" "}
                    <span className="text-base text-sky-800">· {t(SOURCE_LABEL[d.source])}</span>
                  </p>
                  <p className="text-base text-zinc-800">{clean(d.evidence)}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {exercise.lastAnswer !== null && (
        <section>
          <h4 className="mb-1 text-lg font-semibold">{t("profesor.ficha.ultima")}</h4>
          <pre className="overflow-x-auto rounded-md border border-zinc-300 bg-white p-3 font-(family-name:--font-codigo) [font-variant-ligatures:none] text-base text-zinc-900">
            {exercise.lastAnswer || t("profesor.ficha.vacia")}
          </pre>
        </section>
      )}

      {exercise.messages.length > 0 && (
        <details>
          <summary className="cursor-pointer text-lg font-semibold">
            {t("profesor.ficha.conversacion", { n: exercise.messages.length })}
          </summary>
          <ul className="mt-2 flex flex-col gap-2">
            {exercise.messages.map((m, i) => (
              <li
                key={i}
                className={`rounded-lg p-3 text-base ${m.role === "student" ? "bg-zinc-100" : "bg-sky-50 ring-1 ring-sky-200"}`}
              >
                <span className="font-semibold">{m.role === "student" ? t("profesor.ficha.alumno") : t("profesor.ficha.tutor")}:</span> {clean(m.text)}
              </li>
            ))}
          </ul>
        </details>
      )}
    </article>
  );
}

/** «Hoy, 10:42» or «lun 30/11, 10:42». */
function moodWhen(iso: string, idioma: Idioma, t: T): string {
  const date = new Date(iso);
  const time = formatClock(iso, idioma);
  if (date.toDateString() === new Date().toDateString()) return t("profesor.ficha.hoy", { hora: time });
  return `${date.toLocaleDateString(LOCALE[idioma], { weekday: "short", day: "2-digit", month: "2-digit" })}, ${time}`;
}

/** «¿Cómo te ha ido?» (#218, #237): their latest answers and after which exercise. Never a score. */
function MoodHistory({ moods, clean }: { moods: FileMood[]; clean: Clean }) {
  const { idioma, t } = useIdioma();
  return (
    <section aria-labelledby="ficha-animo-titulo" className={`${ISLA} p-5`}>
      <h3 id="ficha-animo-titulo" className="mb-3 text-2xl font-bold">
        {t("profesor.ficha.animo")}
      </h3>
      <ul className="flex flex-col gap-3">
        {moods.map((m, i) => (
          <li key={i} className="flex items-center gap-3">
            <Kodee pose={MOODS[m.mood].pose} size="sm" />
            <div className="min-w-0">
              <p className="text-lg">
                <span className="font-semibold">{t(`comun.animo.${m.mood}`)}</span>
                {m.exercise && <span className="text-zinc-800">{t("profesor.ficha.tras", { ejercicio: m.exercise })}</span>}{" "}
                <span className="text-base text-zinc-600">· {moodWhen(String(m.createdAt), idioma, t)}</span>
              </p>
              {m.note && <p className="text-base text-zinc-800">«{clean(m.note)}»</p>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
