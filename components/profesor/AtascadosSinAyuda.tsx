"use client";

import { CabeceraPanel } from "@/components/ui/cabecera-panel";
import { ISLA } from "@/components/ui/estilos";
import { IconoTutor } from "@/components/ui/iconos";
import type { StuckWithoutHelp } from "@/lib/clase/atascados";
import type { MapStudent } from "@/lib/clase/mapa";
import { Anuncio, useAnuncio } from "./Anuncio";
import { countChange } from "./anuncios";
import { usePolling } from "./use-polling";

/** «3.er fallo hace 7 min», measured against the moment the data arrived. */
function since(iso: string, now: Date): string {
  const minutes = Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return "3.er fallo hace menos de 1 min";
  if (minutes < 60) return `3.er fallo hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return `3.er fallo hace ${hours} h ${minutes % 60} min`;
}

/**
 * «Atascados sin pedir ayuda» (#108): 3 failures in the same exercise, not
 * solved, and no message to the Tutor in it (#122). Refreshed every 3 s like the map.
 */
export function AtascadosSinAyuda({
  onOpen,
  nameOf,
}: {
  onOpen: (student: MapStudent) => void;
  nameOf: (student: MapStudent) => string;
}) {
  const status = usePolling<{ students: StuckWithoutHelp[] }>("/api/clase/atascados");
  const list = status.kind === "ready" ? status.data.students : null;
  const now = status.kind === "ready" ? status.updatedAt : null;
  const news = useAnuncio(status.kind === "ready" ? status.data : null, (a, b) =>
    countChange("Atascados sin pedir ayuda", a.students.length, b.students.length),
  );

  return (
    <section
      aria-labelledby="atascados-titulo"
      className={`${ISLA} border-t-[3px] border-t-orange-600 p-4 dark:border-t-orange-400`}
    >
      <Anuncio text={news} />
      <CabeceraPanel
        icono={<IconoTutor />}
        tesela="bg-orange-100 text-orange-700 dark:bg-orange-400/15 dark:text-orange-300"
        descripcion="Han fallado 3 veces el mismo ejercicio y no han escrito al Tutor en él. Con su último diagnóstico."
      >
        <h2 id="atascados-titulo" tabIndex={-1} className="text-2xl font-bold text-zinc-950 dark:text-zinc-50">
          Atascados sin pedir ayuda {list && <span className="tabular-nums text-zinc-600 dark:text-zinc-400">({list.length})</span>}
        </h2>
      </CabeceraPanel>
      {!list || !now ? (
        <p className="text-lg text-zinc-700 dark:text-zinc-300" role="status">
          {status.kind === "loading" && status.failed
            ? "No se puede conectar con el servidor. Reintentando…"
            : "Cargando los atascados…"}
        </p>
      ) : list.length === 0 ? (
        <p className="text-lg text-zinc-700 dark:text-zinc-300">Nadie está atascado sin haber pedido ayuda.</p>
      ) : (
        // Wide (above the map, #160): the name on the left and one line per exercise, so the
        // block stays short. Beside the map (xl) the name goes on top, as before.
        <ul className="flex flex-col gap-2">
          {list.map(({ student, exercises }) => (
            <li key={student.id} className="md:grid md:grid-cols-[11rem_1fr] md:items-baseline md:gap-x-3 xl:block">
              <button
                type="button"
                onClick={() => onOpen(student)}
                title={`Ver la ficha de ${nameOf(student)}`}
                className="max-w-full truncate rounded-md px-2 py-0.5 text-left text-lg font-semibold text-zinc-950 underline decoration-zinc-400 decoration-2 underline-offset-4 hover:bg-violet-50 hover:decoration-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-700 dark:text-zinc-50 dark:decoration-zinc-500 dark:hover:bg-violet-400/10 dark:hover:decoration-violet-400 dark:focus-visible:ring-violet-400"
              >
                {nameOf(student)}
              </button>
              <ul className="flex flex-col gap-0.5 px-2 text-base text-zinc-800 dark:text-zinc-200">
                {exercises.map((e) => (
                  <li key={e.exerciseId}>
                    <span className="font-semibold">{e.title}</span> · {since(e.stuckSince, now)}
                    {e.diagnosis && (
                      <span className="text-zinc-700 dark:text-zinc-300">
                        {" · "}
                        <span className="sr-only">último diagnóstico: </span>
                        {e.diagnosis}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
