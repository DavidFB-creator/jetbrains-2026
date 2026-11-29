"use client";

import type { StuckWithoutHelp } from "@/lib/clase/atascados";
import type { MapStudent } from "@/lib/clase/mapa";
import { ConAlumnito, Vacio, type AparienciaDe } from "./Alumno";
import { Anuncio, useAnuncio } from "./Anuncio";
import { countChange } from "./anuncios";
import { Cuenta, Seccion } from "./Seccion";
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
  aparienciaDe,
}: {
  onOpen: (student: MapStudent) => void;
  nameOf: (student: MapStudent) => string;
  /** Each student's alumnito, shown before the name (#258). */
  aparienciaDe: AparienciaDe;
}) {
  const status = usePolling<{ students: StuckWithoutHelp[] }>("/api/clase/atascados");
  const list = status.kind === "ready" ? status.data.students : null;
  const now = status.kind === "ready" ? status.updatedAt : null;
  const news = useAnuncio(status.kind === "ready" ? status.data : null, (a, b) =>
    countChange("Atascados sin pedir ayuda", a.students.length, b.students.length),
  );

  return (
    <Seccion
      id="atascados-titulo"
      titulo={<>Atascados sin pedir ayuda {list && <Cuenta n={list.length} />}</>}
      ayuda="Han fallado 3 veces el mismo ejercicio y no han escrito al Tutor en él. Con su último diagnóstico."
    >
      <Anuncio text={news} />
      {!list || !now ? (
        <p className="text-lg text-zinc-700 dark:text-zinc-300" role="status">
          {status.kind === "loading" && status.failed
            ? "No se puede conectar con el servidor. Reintentando…"
            : "Cargando los atascados…"}
        </p>
      ) : list.length === 0 ? (
        <Vacio pose="contento">Nadie atascado sin pedir ayuda.</Vacio>
      ) : (
        // In half the width (#241): the name on top, one line per exercise below.
        <ul className="flex flex-col gap-3">
          {list.map(({ student, exercises }) => (
            <li key={student.id}>
              <ConAlumnito apariencia={aparienciaDe(student.id)}>
              <button
                type="button"
                onClick={() => onOpen(student)}
                title={`Ver la ficha de ${nameOf(student)}`}
                className="max-w-full truncate rounded-md px-2 py-0.5 text-left text-lg font-semibold text-zinc-950 underline decoration-zinc-400 decoration-2 underline-offset-4 hover:bg-sky-50 hover:decoration-sky-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 dark:text-zinc-50 dark:decoration-zinc-500 dark:hover:bg-sky-400/10 dark:hover:decoration-sky-400 dark:focus-visible:ring-sky-400"
              >
                {nameOf(student)}
              </button>
              </ConAlumnito>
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
    </Seccion>
  );
}
