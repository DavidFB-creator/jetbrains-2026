"use client";

import { CabeceraPanel } from "@/components/ui/cabecera-panel";
import { FOCO, ISLA } from "@/components/ui/estilos";
import { IconoGrupo } from "@/components/ui/iconos";
import { Kodee } from "@/components/ui/kodee";
import { MOOD_IDS, MOODS, projectableMood, type ClassMood } from "@/lib/clase/animo";
import type { MapStudent } from "@/lib/clase/mapa";
import { formatClock } from "./LoHeExplicado";
import { useProjectorMode } from "./modo-proyector";
import { usePolling } from "./use-polling";

export const MOOD_HEADING_ID = "animo-titulo";

/** What GET /api/clase/animo sends: the dates as text. */
type ClassMoodJson = Omit<ClassMood, "alumnos"> & { alumnos: (Omit<ClassMood["alumnos"][number], "createdAt"> & { createdAt: string })[] };

/**
 * «¿Cómo os ha ido?» (#218): how the class feels, from the last 2 hours. The 6 Kodee with how
 * many chose each one, without names; unfolded, who said what, to know whom to go to. With
 * projector mode on, only the counts. No averages, no «the happiest class»: it never scores.
 */
export function AnimoClase({ onOpen, nameOf }: { onOpen: (student: MapStudent) => void; nameOf: (student: MapStudent) => string }) {
  const status = usePolling<ClassMoodJson>("/api/clase/animo");
  const projector = useProjectorMode();
  const mood = status.kind === "ready" ? status.data : null;
  const answered = mood ? mood.alumnos.length : 0;

  return (
    <section aria-labelledby={MOOD_HEADING_ID} className={`${ISLA} border-t-[3px] border-t-violet-600 p-4 dark:border-t-violet-400`}>
      <CabeceraPanel
        icono={<IconoGrupo />}
        tesela="bg-violet-100 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300"
        descripcion="Cómo dicen que se sienten, en las 2 últimas horas. Para saber a quién acercarte."
      >
        <h2 id={MOOD_HEADING_ID} tabIndex={-1} className="text-2xl font-bold text-zinc-950 dark:text-zinc-50">
          ¿Cómo os ha ido?
        </h2>
      </CabeceraPanel>

      {!mood ? (
        <p className="text-lg text-zinc-700 dark:text-zinc-300" role="status">
          {status.kind === "loading" && status.failed ? "No se puede conectar con el servidor. Reintentando…" : "Cargando el ánimo de la clase…"}
        </p>
      ) : answered === 0 ? (
        <p className="text-lg text-zinc-700 dark:text-zinc-300">Todavía nadie ha dicho cómo le ha ido.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {/* Only the counts, also with projector mode on (projectableMood never has names). */}
          <ul aria-label="Resumen, sin nombres" className="grid grid-cols-3 gap-2">
            {MOOD_IDS.map((id) => {
              const count = projectableMood(mood).resumen[id];
              return (
                <li
                  key={id}
                  className={`flex flex-col items-center rounded-lg p-1.5 text-center ${count === 0 ? "opacity-60" : "bg-zinc-50 dark:bg-white/[0.04]"}`}
                >
                  <Kodee pose={MOODS[id].pose} size="sm" />
                  <span className="text-base font-semibold text-zinc-900 dark:text-zinc-100">{MOODS[id].label}</span>
                  <span className="text-xl font-bold tabular-nums text-zinc-950 dark:text-zinc-50">
                    <span className="sr-only">: </span>
                    {count}
                  </span>
                </li>
              );
            })}
          </ul>
          {!projector && (
            <details>
              <summary className="cursor-pointer text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                Quién ha dicho qué ({answered})
              </summary>
              <ul className="mt-2 flex flex-col gap-2">
                {mood.alumnos.map((a) => (
                  <li key={a.id} className="rounded-lg bg-zinc-50 p-2.5 dark:bg-white/[0.04]">
                    <p className="flex flex-wrap items-baseline gap-x-2 text-lg">
                      <button
                        type="button"
                        onClick={() => onOpen({ id: a.id, name: a.name })}
                        className={`rounded-sm font-semibold text-sky-900 underline underline-offset-2 hover:text-sky-700 dark:text-sky-200 ${FOCO}`}
                      >
                        {nameOf({ id: a.id, name: a.name })}
                      </button>
                      <span className="text-zinc-900 dark:text-zinc-100">{MOODS[a.mood].label}</span>
                      <span className="text-base text-zinc-600 tabular-nums dark:text-zinc-400">· {formatClock(a.createdAt)}</span>
                    </p>
                    {a.note && <p className="text-base text-zinc-800 dark:text-zinc-200">«{a.note}»</p>}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </section>
  );
}
