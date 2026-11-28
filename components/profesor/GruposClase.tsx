"use client";

import type { SavedExplanation } from "@/lib/clase/explicaciones";
import { GROUP_MIN_CONFIDENCE, type ClassGroup } from "@/lib/clase/grupos";
import { Explicaciones } from "./Explicaciones";
import { usePolling } from "./use-polling";

// This panel shows what happens in the class; it never tells the teacher what to do.

type SavedByCategory = Partial<Record<string, SavedExplanation>>;

/** `initialExplanations`: the latest saved proposal of each category, read on the server. */
export function GruposClase({ initialExplanations = {} }: { initialExplanations?: SavedByCategory }) {
  const status = usePolling<{ groups: ClassGroup[] }>("/api/clase/grupos");

  return (
    <section aria-labelledby="grupos-titulo" className="flex flex-col gap-4">
      <header>
        <h2 id="grupos-titulo" className="text-3xl font-bold tracking-tight text-zinc-950">
          Errores repetidos
        </h2>
        <p className="mt-1 text-lg text-zinc-700">
          Alumnos agrupados por la idea equivocada que ha detectado el Diagnosticador (con una confianza del{" "}
          {Math.round(GROUP_MIN_CONFIDENCE * 100)} % o más).
          {status.kind === "ready" && status.error && " Sin conexión: mostrando los últimos datos recibidos."}
        </p>
      </header>

      {status.kind === "loading" ? (
        <p className="text-xl text-zinc-700" role="status">
          {status.failed ? "No se puede conectar con el servidor. Reintentando…" : "Cargando los errores de la clase…"}
        </p>
      ) : status.data.groups.length === 0 ? (
        <div className="rounded-xl border-2 border-dashed border-zinc-400 bg-white p-8 text-center">
          <p className="text-2xl font-bold text-zinc-950">Todavía no hay errores repetidos</p>
          <p className="mx-auto mt-2 max-w-2xl text-lg text-zinc-700">
            Cuando un alumno falle un ejercicio, el Diagnosticador identificará la idea de fondo y aparecerá aquí,
            junto a los compañeros que tengan la misma.
          </p>
        </div>
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {status.data.groups.map((group) => (
            <li key={group.category}>
              <GroupCard group={group} saved={initialExplanations[group.category]} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function GroupCard({ group, saved }: { group: ClassGroup; saved?: SavedExplanation }) {
  const count = group.students.length;
  return (
    // Uncontrolled <details>: it stays open across refreshes because React keeps the node.
    <details className="group rounded-xl border-l-8 border-violet-700 bg-white ring-1 ring-zinc-300">
      <summary className="flex cursor-pointer list-none items-start gap-4 p-5 [&::-webkit-details-marker]:hidden">
        <span className="min-w-16 text-center text-5xl font-bold leading-none tabular-nums text-violet-800">{count}</span>
        <span className="flex-1">
          <span className="block text-lg font-medium text-zinc-700">{count === 1 ? "alumno" : "alumnos"}</span>
          <span className="block text-2xl font-bold leading-tight text-zinc-950">{group.name}</span>
        </span>
        <span aria-hidden className="mt-1 text-2xl text-zinc-500 transition-transform group-open:rotate-90">
          ›
        </span>
      </summary>

      <div className="flex flex-col gap-4 border-t border-zinc-200 p-5">
        <p className="text-lg text-zinc-900">
          <span className="font-semibold">Quiénes:</span> {group.students.map((s) => s.name).join(", ")}
        </p>
        <div>
          <h3 className="mb-2 text-lg font-semibold text-zinc-950">
            {group.examples.length === 1 ? "Ejemplo reciente" : "Ejemplos recientes"}
          </h3>
          <ul className="flex flex-col gap-3">
            {group.examples.map((example, i) => (
              <li key={i} className="rounded-lg bg-zinc-50 p-4 ring-1 ring-zinc-200">
                <p className="mb-2 text-lg font-semibold text-zinc-950">{example.studentName}</p>
                {example.answer ? (
                  <pre className="mb-2 overflow-x-auto rounded-md bg-zinc-900 p-3 font-mono text-base text-zinc-50">
                    {example.answer}
                  </pre>
                ) : (
                  <p className="mb-2 text-base italic text-zinc-600">Sin respuesta guardada.</p>
                )}
                <p className="text-lg text-zinc-800">
                  <span className="font-semibold">Evidencia:</span> {example.evidence}
                </p>
              </li>
            ))}
          </ul>
        </div>
        <Explicaciones category={group.category} initial={saved} />
      </div>
    </details>
  );
}
