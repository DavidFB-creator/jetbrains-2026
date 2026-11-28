"use client";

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
      className="rounded-xl border-l-8 border-orange-600 bg-white p-5 ring-1 ring-zinc-300"
    >
      <Anuncio text={news} />
      <h2 id="atascados-titulo" tabIndex={-1} className="text-2xl font-bold text-zinc-950">
        Atascados sin pedir ayuda {list && <span className="tabular-nums text-zinc-600">({list.length})</span>}
      </h2>
      <p className="mb-3 text-base text-zinc-700">
        Han fallado 3 veces el mismo ejercicio y no han escrito al Tutor en él
      </p>
      {!list || !now ? (
        <p className="text-lg text-zinc-700">
          {status.kind === "loading" && status.failed ? "No se puede conectar. Reintentando…" : "Cargando…"}
        </p>
      ) : list.length === 0 ? (
        <p className="text-lg text-zinc-700">Nadie está atascado sin haber pedido ayuda.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {list.map(({ student, exercises }) => (
            <li key={student.id}>
              <button
                type="button"
                onClick={() => onOpen(student)}
                title={`Ver la ficha de ${nameOf(student)}`}
                className="rounded-md px-2 py-1 text-left text-xl font-semibold text-zinc-950 underline decoration-zinc-400 decoration-2 underline-offset-4 hover:bg-violet-50 hover:decoration-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-700"
              >
                {nameOf(student)}
              </button>
              <ul className="mt-0.5 flex px-2 flex-col gap-0.5 text-base text-zinc-800">
                {exercises.map((e) => (
                  <li key={e.exerciseId}>
                    <span className="font-medium">{e.title}</span> · {since(e.stuckSince, now)}
                    {e.diagnosis && <span className="block text-zinc-700">Último diagnóstico: {e.diagnosis}</span>}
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
