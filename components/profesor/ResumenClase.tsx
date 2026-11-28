"use client";

import { useState } from "react";
import type { ClassSummaryWithPlan } from "@/lib/clase/resumen-servidor";
import type { SummaryStudent } from "@/lib/clase/resumen";
import type { ExerciseType } from "@/lib/types";
import { hideName } from "./alias";
import { DescargarCsv } from "./DescargarCsv";
import { FichaAlumno } from "./FichaAlumno";
import { formatClock } from "./LoHeExplicado";
import { useStudentName } from "./modo-proyector";
import { usePolling } from "./use-polling";

// This page describes what happened in the class; it never tells the teacher what to do.

const TYPE_LABEL: Record<ExerciseType, string> = {
  fix: "Arreglar el código",
  predict: "Predecir la salida",
  parsons: "Ordenar las líneas",
};

type NameOf = (student: { id: string; name: string }) => string;

/** End-of-class summary (#101). Loaded in the browser so projector mode never sends a real name in the HTML. */
export function ResumenClase() {
  const status = usePolling<ClassSummaryWithPlan>("/api/clase/resumen");
  const data = status.kind === "ready" ? status.data : null;
  const nameOf = useStudentName(data ? data.perStudent.map((s) => s.id) : []);
  const [selected, setSelected] = useState<{ id: string; name: string } | null>(null);

  if (status.kind === "loading") {
    return (
      <p className="text-xl text-zinc-700" role="status">
        {status.failed ? "No se puede conectar con el servidor. Reintentando…" : "Cargando el resumen de la clase…"}
      </p>
    );
  }
  const summary = status.data;
  const day = status.updatedAt.toLocaleDateString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <div className="flex flex-col gap-10">
      <p className="text-xl text-zinc-700">
        Clase del {day} · datos de las {formatClock(status.updatedAt.toISOString())}
        {status.error && <span className="print:hidden"> · sin conexión: mostrando los últimos datos recibidos</span>}
      </p>
      {summary.students > 0 && <DescargarCsv nameOf={nameOf} />}

      {summary.students === 0 ? (
        <div className="rounded-xl border-2 border-dashed border-zinc-400 bg-white p-8">
          <p className="text-2xl font-bold text-zinc-950">Todavía no hay alumnos en la clase</p>
          <p className="mt-2 max-w-3xl text-lg text-zinc-700">
            Cuando los alumnos entren y trabajen, aquí saldrán las cifras de la clase, los errores del día (y si los
            explicaste, cuántos lo resolvieron después), el calentamiento aprobado para mañana y una línea por alumno
            con lo que más le ha costado.
          </p>
        </div>
      ) : (
        <>
          <Cifras summary={summary} nameOf={nameOf} />
          <Errores summary={summary} />
          <Manana summary={summary} nameOf={nameOf} />
          <PorAlumno summary={summary} nameOf={nameOf} onOpen={setSelected} />
        </>
      )}

      {selected && <FichaAlumno key={selected.id} student={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4 break-inside-avoid-page">
      <h2 id={id} className="text-3xl font-bold tracking-tight text-zinc-950">
        {title}
      </h2>
      {children}
    </section>
  );
}

const names = (list: { id: string; name: string }[], nameOf: NameOf) =>
  list.length === 0 ? "nadie" : list.map(nameOf).join(", ");

function Cifras({ summary, nameOf }: { summary: ClassSummaryWithPlan; nameOf: NameOf }) {
  const cells = summary.students * summary.exercises;
  return (
    <Section id="resumen-cifras" title="Cifras de la clase">
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Figure label={summary.students === 1 ? "alumno" : "alumnos"} value={summary.students} />
        <Figure label={`ejercicios resueltos de ${cells} (${summary.exercises} por alumno)`} value={summary.solved} />
        <Figure
          label="necesitan apoyo"
          value={summary.needsSupport.length}
          detail={names(summary.needsSupport, nameOf)}
        />
        <Figure label="van sobrados" value={summary.ahead.length} detail={names(summary.ahead, nameOf)} />
      </dl>
    </Section>
  );
}

function Figure({ label, value, detail }: { label: string; value: number; detail?: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl bg-white p-5 ring-1 ring-zinc-300">
      <dt className="order-2 text-lg font-medium text-zinc-700">{label}</dt>
      <dd className="order-1 text-5xl font-bold leading-none tabular-nums text-zinc-950">{value}</dd>
      {detail && <dd className="order-3 text-base text-zinc-800">{detail}</dd>}
    </div>
  );
}

function Errores({ summary }: { summary: ClassSummaryWithPlan }) {
  return (
    <Section id="resumen-errores" title="Errores del día">
      {summary.errors.length === 0 ? (
        <p className="text-lg text-zinc-700">El Diagnosticador no ha detectado errores repetidos hoy.</p>
      ) : (
        // On a phone the four columns do not fit: the table scrolls inside its box, not the page.
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-lg">
            <thead>
              <tr className="border-b-2 border-zinc-400">
                <th scope="col" className="py-2 pr-4 font-semibold">
                  Error
                </th>
                <th scope="col" className="py-2 pr-4 text-right font-semibold">
                  Lo tuvieron
                </th>
                <th scope="col" className="py-2 pr-4 text-right font-semibold">
                  Siguen con él
                </th>
                <th scope="col" className="py-2 font-semibold">
                  «Lo he explicado»
                </th>
              </tr>
            </thead>
            <tbody>
              {summary.errors.map((e) => (
                <tr key={e.category} className="border-b border-zinc-200 align-top">
                  <th scope="row" className="py-3 pr-4 font-semibold">
                    {e.name}
                  </th>
                  <td className="py-3 pr-4 text-right tabular-nums">{e.had}</td>
                  <td className="py-3 pr-4 text-right tabular-nums">{e.still}</td>
                  <td className="py-3 text-base">
                    {e.mark ? (
                      <>
                        A las {formatClock(e.mark.explainedAt)} · {e.mark.solved} de {e.mark.total} lo{" "}
                        {e.mark.solved === 1 ? "resolvió" : "resolvieron"} después
                      </>
                    ) : (
                      <span className="text-zinc-600">Sin marcar</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}

function Manana({ summary, nameOf }: { summary: ClassSummaryWithPlan; nameOf: NameOf }) {
  const plan = summary.plan;
  // The AI's text may cite a student: in projector mode, swap every name for its alias.
  const clean = (text: string) =>
    summary.perStudent.reduce((t, s) => {
      const shown = nameOf(s);
      return shown === s.name ? t : hideName(t, s.name, shown);
    }, text);
  return (
    <Section id="resumen-manana" title="Para mañana">
      {!plan ? (
        <p className="text-lg text-zinc-700">No hay un calentamiento aprobado para mañana.</p>
      ) : (
        <div className="flex flex-col gap-3 rounded-xl bg-white p-5 ring-1 ring-zinc-300">
          <p className="text-base font-medium text-zinc-700">
            Calentamiento aprobado · {TYPE_LABEL[plan.type as ExerciseType] ?? plan.type}
          </p>
          <p className="text-2xl font-bold">{clean(plan.title)}</p>
          <p className="text-lg text-zinc-900">{clean(plan.statement)}</p>
          <pre className="overflow-x-auto rounded-md bg-zinc-900 p-3 font-mono text-base text-zinc-50 print:ring-1 print:ring-zinc-400">
            {plan.code}
          </pre>
          {plan.teacherNotes && (
            <p className="text-lg text-zinc-900">
              <span className="font-semibold">Tus notas:</span> {clean(plan.teacherNotes)}
            </p>
          )}
        </div>
      )}
    </Section>
  );
}

function hardestText(student: SummaryStudent): string {
  const h = student.hardest;
  if (!h) return "Todavía no ha empezado ningún ejercicio.";
  if (h.solved && h.attempts <= 1) return "Todo lo que ha empezado le ha salido a la primera.";
  const attempts = `${h.attempts} ${h.attempts === 1 ? "intento" : "intentos"}`;
  return `Lo que más le ha costado: «${h.title}» (${attempts}, ${h.solved ? "resuelto" : "sin resolver"}).`;
}

function PorAlumno({
  summary,
  nameOf,
  onOpen,
}: {
  summary: ClassSummaryWithPlan;
  nameOf: NameOf;
  onOpen: (student: { id: string; name: string }) => void;
}) {
  return (
    <Section id="resumen-alumnos" title="Por alumno">
      <ul className="flex flex-col divide-y divide-zinc-200 rounded-xl bg-white ring-1 ring-zinc-300">
        {/* By what is shown: alphabetical, or Alumno 1, 2, 3… in projector mode (the order of the real names would hint at them). */}
        {[...summary.perStudent]
          .sort((a, b) => nameOf(a).localeCompare(nameOf(b), "es", { numeric: true }))
          .map((s) => (
            <li key={s.id} className="flex flex-col gap-1 px-5 py-3 break-inside-avoid sm:flex-row sm:gap-4">
              <span className="shrink-0 sm:w-56">
                <button
                  type="button"
                  onClick={() => onOpen(s)}
                  title="Abrir su ficha"
                  className="text-left text-lg font-semibold text-sky-800 underline hover:text-sky-950 print:no-underline"
                >
                  {nameOf(s)}
                </button>
                <span className="block text-base text-zinc-700 tabular-nums">
                  {s.solved} de {summary.exercises} resueltos
                </span>
              </span>
              <span className="text-lg text-zinc-900">
                {hardestText(s)}
                {s.error && <span className="text-zinc-700"> Error más repetido: {s.error}.</span>}
              </span>
            </li>
          ))}
      </ul>
    </Section>
  );
}
