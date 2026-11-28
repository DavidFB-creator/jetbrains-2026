"use client";

import { useEffect, useState } from "react";
import { NEEDS_SUPPORT_MIN_STUCK, type ClassMap, type MapCell, type MapStudent } from "@/lib/clase/mapa";
import type { CellState } from "@/lib/types";

/** How often the map asks the server for fresh data. */
export const REFRESH_MS = 3000;

const STATE_STYLE: Record<CellState, { label: string; symbol: string; className: string }> = {
  solved: { label: "Resuelto", symbol: "✓", className: "bg-emerald-700 text-white" },
  in_progress: { label: "Trabajando", symbol: "…", className: "bg-amber-300 text-zinc-950" },
  stuck: { label: "Atascado", symbol: "!", className: "bg-red-700 text-white" },
  not_started: { label: "Sin empezar", symbol: "", className: "bg-zinc-100 text-zinc-500 ring-1 ring-inset ring-zinc-300" },
};
const LEGEND_ORDER: CellState[] = ["stuck", "in_progress", "solved", "not_started"];

type Status = { kind: "loading" } | { kind: "ready"; map: ClassMap; updatedAt: Date; error: boolean };

export function MapaClase() {
  const [status, setStatus] = useState<Status>({ kind: "loading" });
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function refresh() {
      try {
        const res = await fetch("/api/clase/mapa", { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const map = (await res.json()) as ClassMap;
        if (!cancelled) setStatus({ kind: "ready", map, updatedAt: new Date(), error: false });
      } catch {
        if (cancelled) return;
        setStatus((prev) => (prev.kind === "ready" ? { ...prev, error: true } : prev));
        setLoadError(true);
      }
      // Wait for each answer before asking again, so slow requests never pile up.
      if (!cancelled) timer = setTimeout(refresh, REFRESH_MS);
    }

    void refresh();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  if (status.kind === "loading") {
    return (
      <p className="text-2xl text-zinc-700" role="status">
        {loadError ? "No se puede conectar con el servidor. Reintentando…" : "Cargando el mapa de la clase…"}
      </p>
    );
  }

  const { map, updatedAt, error } = status;
  return (
    <div className="flex flex-col gap-8">
      <p className="text-lg text-zinc-700" role="status">
        {error
          ? `Sin conexión: mostrando los datos de las ${formatTime(updatedAt)}. Reintentando…`
          : `Se actualiza solo cada ${REFRESH_MS / 1000} s · última vez a las ${formatTime(updatedAt)}`}
      </p>

      {map.students.length === 0 ? (
        <EmptyState title="Todavía no ha entrado ningún alumno">
          Cuando un alumno escriba su nombre en la pantalla de inicio, aparecerá aquí con una casilla por ejercicio y
          verás en directo si va bien, si está trabajando o si se ha atascado.
        </EmptyState>
      ) : map.exercises.length === 0 ? (
        <EmptyState title="Todavía no hay ejercicios">
          Ya han entrado {map.students.length} alumnos, pero no hay ejercicios cargados. Cuando los haya, aparecerá
          una columna por ejercicio.
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-8 xl:flex-row xl:items-start">
          <section aria-labelledby="mapa-titulo" className="min-w-0 flex-1">
            <h2 id="mapa-titulo" className="sr-only">
              Mapa de alumnos por ejercicio
            </h2>
            <Legend />
            <Grid map={map} />
          </section>
          <aside className="grid gap-6 sm:grid-cols-2 xl:w-80 xl:grid-cols-1">
            <StudentList
              title="Necesitan apoyo"
              description={`Atascados en ${NEEDS_SUPPORT_MIN_STUCK} ejercicios o más`}
              students={map.needsSupport}
              empty="Nadie está atascado en varios ejercicios."
              accent="border-red-700"
            />
            <StudentList
              title="Van sobrados"
              description="Lo han resuelto todo a la primera o casi"
              students={map.ahead}
              empty="Nadie lo ha terminado todo todavía."
              accent="border-emerald-700"
            />
          </aside>
        </div>
      )}
    </div>
  );
}

function Legend() {
  return (
    <ul className="mb-4 flex flex-wrap gap-x-6 gap-y-2 text-lg text-zinc-900" aria-label="Leyenda">
      {LEGEND_ORDER.map((state) => (
        <li key={state} className="flex items-center gap-2">
          <span
            aria-hidden
            className={`inline-flex h-7 w-7 items-center justify-center rounded-md text-base font-bold ${STATE_STYLE[state].className}`}
          >
            {STATE_STYLE[state].symbol}
          </span>
          {STATE_STYLE[state].label}
        </li>
      ))}
      <li className="text-zinc-700">El número es cuántas veces ha pulsado «Comprobar».</li>
    </ul>
  );
}

function Grid({ map }: { map: ClassMap }) {
  const cells = new Map<string, MapCell>(map.cells.map((c) => [`${c.studentId}/${c.exerciseId}`, c]));
  return (
    <div className="overflow-x-auto rounded-xl ring-1 ring-zinc-300">
      <table className="w-full border-separate border-spacing-1.5 bg-white text-lg">
        <thead>
          <tr>
            <th scope="col" className="sticky left-0 bg-white px-3 py-2 text-left font-semibold text-zinc-950">
              Alumno
            </th>
            {map.exercises.map((exercise, i) => (
              <th
                key={exercise.id}
                scope="col"
                title={exercise.title}
                className="min-w-24 px-2 py-2 text-center align-bottom font-semibold text-zinc-950"
              >
                <span className="block text-base text-zinc-600">Ej. {i + 1}</span>
                <span className="line-clamp-2 text-base leading-tight">{exercise.title}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {map.students.map((student) => (
            <tr key={student.id}>
              <th
                scope="row"
                className="sticky left-0 max-w-56 truncate bg-white px-3 text-left text-xl font-semibold text-zinc-950"
              >
                {student.name}
              </th>
              {map.exercises.map((exercise) => {
                const cell = cells.get(`${student.id}/${exercise.id}`);
                const state = cell?.state ?? "not_started";
                const attempts = cell?.attempts ?? 0;
                const style = STATE_STYLE[state];
                return (
                  <td
                    key={exercise.id}
                    className={`h-14 rounded-lg text-center text-xl font-bold tabular-nums ${style.className}`}
                    aria-label={`${student.name}, ${exercise.title}: ${style.label.toLowerCase()}, ${attempts} ${attempts === 1 ? "intento" : "intentos"}`}
                  >
                    {state === "not_started" ? (
                      ""
                    ) : (
                      <>
                        <span aria-hidden className="mr-1">
                          {style.symbol}
                        </span>
                        {attempts}
                      </>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function StudentList(props: {
  title: string;
  description: string;
  students: MapStudent[];
  empty: string;
  accent: string;
}) {
  return (
    <section className={`rounded-xl border-l-8 bg-white p-5 ring-1 ring-zinc-300 ${props.accent}`}>
      <h2 className="text-2xl font-bold text-zinc-950">
        {props.title} <span className="tabular-nums text-zinc-600">({props.students.length})</span>
      </h2>
      <p className="mb-3 text-base text-zinc-700">{props.description}</p>
      {props.students.length === 0 ? (
        <p className="text-lg text-zinc-700">{props.empty}</p>
      ) : (
        <ul className="flex flex-col gap-1 text-xl font-medium text-zinc-950">
          {props.students.map((s) => (
            <li key={s.id}>{s.name}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

function EmptyState({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border-2 border-dashed border-zinc-400 bg-white p-10 text-center">
      <h2 className="mb-3 text-3xl font-bold text-zinc-950">{title}</h2>
      <p className="mx-auto max-w-2xl text-xl text-zinc-700">{children}</p>
    </div>
  );
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}
