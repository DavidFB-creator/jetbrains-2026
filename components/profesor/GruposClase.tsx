"use client";

import { useEffect, useRef, useState } from "react";
import { Kodee } from "@/components/ui/kodee";
import type { SavedExplanation } from "@/lib/clase/explicaciones";
import type { TeachingStatus } from "@/lib/clase/explicado-servidor";
import { GROUP_MIN_CONFIDENCE, type ClassGroup } from "@/lib/clase/grupos";
import { hideName } from "./alias";
import { Anuncio, useAnuncio } from "./Anuncio";
import { groupChanges, markChanges } from "./anuncios";
import { Explicaciones } from "./Explicaciones";
import { BotonesExplicado, GROUPS_HEADING_ID, ResumenExplicado } from "./LoHeExplicado";
import { useStudentName } from "./modo-proyector";
import { Cuenta, Seccion } from "./Seccion";
import { useSessionExpired } from "./sesion";
import { sameOrder, stableOrder } from "./orden-estable";
import { usePolling } from "./use-polling";

// This panel shows what happens in the class; it never tells the teacher what to do.

type SavedByCategory = Partial<Record<string, SavedExplanation>>;

/** `initialExplanations`: the latest saved proposal of each category, read on the server. */
export function GruposClase({ initialExplanations = {} }: { initialExplanations?: SavedByCategory }) {
  const status = usePolling<{ groups: ClassGroup[] }>("/api/clase/grupos");
  // «Lo he explicado» marks and their progress (#90), refreshed like the groups.
  const teaching = usePolling<{ marks: TeachingStatus[] }>("/api/clase/explicado");
  const marks = teaching.kind === "ready" ? teaching.data.marks : [];
  const markOf = (category: string) => marks.find((m) => m.category === category);
  // For screen readers: only what changed in a refresh (#134).
  const groupsNews = useAnuncio(status.kind === "ready" ? status.data : null, (a, b) =>
    groupChanges(sizes(a.groups), sizes(b.groups)),
  );
  const expired = useSessionExpired();
  const marksNews = useAnuncio(teaching.kind === "ready" ? teaching.data : null, (a, b) => markChanges(a.marks, b.marks));

  // Stable order while the page is open: sorted by size the first time, then each
  // card keeps its place (a reload sorts again). Updating state during render is
  // React's pattern for state derived from the previous render.
  const [order, setOrder] = useState<string[] | null>(null);
  const sorted = status.kind === "ready" ? stableOrder(order, status.data.groups, (g) => g.category) : null;
  const nameOf = useStudentName(sorted ? sorted.items.flatMap((g) => g.students.map((s) => s.id)) : []);
  if (sorted && !sameOrder(order, sorted.order)) setOrder(sorted.order);
  // Explained groups that are now empty (everybody solved it): they keep a small card.
  const emptied = sorted ? marks.filter((m) => !sorted.items.some((g) => g.category === m.category)) : [];

  return (
    // Folded but open (#241): it is the heart of the panel, and the demo opens a group at once.
    <Seccion
      id={GROUPS_HEADING_ID}
      plegable
      abierta
      titulo={<>Errores repetidos {sorted && <Cuenta n={sorted.items.length} />}</>}
      ayuda={`Alumnos agrupados por la idea equivocada que ha detectado el Diagnosticador (con una confianza del ${Math.round(GROUP_MIN_CONFIDENCE * 100)} % o más).`}
    >
      <Anuncio text={groupsNews} />
      <Anuncio text={marksNews} />
      {status.kind === "ready" && status.error && (
        <p className="flex items-center gap-3 text-base text-zinc-700 dark:text-zinc-300">
          {!expired && <Kodee pose="patinando" size="sm" />}
          {expired ? "Sesión caducada: mostrando los últimos datos recibidos." : "Sin conexión: mostrando los últimos datos recibidos."}
        </p>
      )}

      {status.kind === "loading" ? (
        <p className="text-xl text-zinc-700 dark:text-zinc-300" role="status">
          {status.failed ? "No se puede conectar con el servidor. Reintentando…" : "Cargando los errores de la clase…"}
        </p>
      ) : !sorted || (sorted.items.length === 0 && emptied.length === 0) ? (
        <p className="text-lg text-zinc-700 dark:text-zinc-300">
          Todavía no hay errores repetidos. Saldrán aquí cuando varios alumnos fallen por la misma idea.
        </p>
      ) : (
        // A list with dividers, not cards (#241): the number and the idea, and the rest when opened.
        <ul className="flex flex-col divide-y divide-zinc-200 border-y border-zinc-200 dark:divide-white/10 dark:border-white/10">
          {sorted.items.map((group) => (
            <li key={group.category}>
              <GroupCard
                group={group}
                saved={initialExplanations[group.category]}
                nameOf={nameOf}
                mark={markOf(group.category)}
                onTeachingChange={teaching.refresh}
              />
            </li>
          ))}
          {emptied.map((mark) => (
            <li key={mark.category}>
              <EmptiedCard mark={mark} onTeachingChange={teaching.refresh} />
            </li>
          ))}
        </ul>
      )}
    </Seccion>
  );
}

const sizes = (groups: ClassGroup[]) => groups.map((g) => ({ category: g.category, name: g.name, size: g.students.length }));

/** How long the number of a card stays highlighted after it changes. */
const FLASH_MS = 2000;

/** An explained group nobody is in any more. */
function EmptiedCard({ mark, onTeachingChange }: { mark: TeachingStatus; onTeachingChange: () => void }) {
  return (
    <div className="flex flex-col gap-2 px-2 py-3">
      <span className="text-xl font-semibold leading-tight text-zinc-950 dark:text-zinc-50">
        {mark.name} <span className="text-base font-normal text-zinc-600 dark:text-zinc-400">· ya no queda nadie en el grupo</span>
      </span>
      <ResumenExplicado mark={mark} />
      <BotonesExplicado
        category={mark.category as Exclude<TeachingStatus["category"], "other">}
        mark={mark}
        onChange={onTeachingChange}
        canMarkAgain={false}
      />
    </div>
  );
}

function GroupCard({
  group,
  saved,
  nameOf,
  mark,
  onTeachingChange,
}: {
  mark: TeachingStatus | undefined;
  onTeachingChange: () => void;
  group: ClassGroup;
  saved?: SavedExplanation;
  nameOf: (student: { id: string; name: string }) => string;
}) {
  // Examples only carry the name: find the student to show the same alias as everywhere else.
  const exampleName = (studentName: string) => {
    const student = group.students.find((s) => s.name === studentName);
    // Not found: an unknown id gives «Alumno» in projector mode, never the real name.
    return nameOf(student ?? { id: "", name: studentName });
  };
  const count = group.students.length;
  const countRef = useRef<HTMLSpanElement>(null);
  const previousCount = useRef(count);

  // When the number changes (not on the first render), highlight it for a moment.
  useEffect(() => {
    if (previousCount.current === count) return;
    previousCount.current = count;
    // The highlight is only decoration: skipped with «reduce motion» (#134). The number still changes.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    countRef.current?.animate(
      [
        { color: "#b45309", transform: "scale(1.35)" },
        { color: "#b45309", transform: "scale(1.35)", offset: 0.4 },
        { color: "", transform: "scale(1)" },
      ],
      { duration: FLASH_MS, easing: "ease-out" },
    );
  }, [count]);

  return (
    // Uncontrolled <details>: it stays open across refreshes because React keeps the node.
    <details className="group/grupo">
      <summary className="flex cursor-pointer list-none items-center gap-4 rounded-md px-2 py-3 transition-colors hover:bg-zinc-50 dark:hover:bg-white/[0.03] [&::-webkit-details-marker]:hidden">
        <span
          ref={countRef}
          className="min-w-12 text-center text-3xl font-bold leading-none tabular-nums text-sky-800 dark:text-sky-300"
        >
          {count}
          <span className="sr-only">{count === 1 ? " alumno" : " alumnos"}</span>
        </span>
        <span className="flex-1">
          <span className="block text-xl font-semibold leading-tight text-balance text-zinc-950 dark:text-zinc-50">{group.name}</span>
          {mark && <ResumenExplicado mark={mark} />}
        </span>
        {/* The same chevron as every folded block of the app (#258). */}
        <span aria-hidden className="text-zinc-600 group-open/grupo:rotate-180 motion-safe:transition-transform dark:text-zinc-400">
          ▾
        </span>
      </summary>

      <div className="flex flex-col gap-4 px-2 pt-1 pb-5 sm:pl-18">
        <p className="text-lg text-zinc-900 dark:text-zinc-100">
          <span className="font-semibold">Quiénes:</span> {group.students.map(nameOf).join(", ")}
        </p>
        <div>
          <h3 className="mb-2 text-lg font-semibold text-zinc-950 dark:text-zinc-50">
            {group.examples.length === 1 ? "Ejemplo reciente" : "Ejemplos recientes"}
          </h3>
          <ul className="flex flex-col gap-3">
            {group.examples.map((example, i) => (
              <li key={i} className="rounded-lg bg-zinc-50 p-4 dark:bg-[#131417]">
                <p className="mb-2 text-lg font-semibold text-zinc-950 dark:text-zinc-50">{exampleName(example.studentName)}</p>
                {example.answer ? (
                  <pre className="mb-2 overflow-x-auto rounded-md bg-zinc-900 p-3 font-(family-name:--font-codigo) [font-variant-ligatures:none] text-base text-zinc-50 dark:bg-black/40">
                    {example.answer}
                  </pre>
                ) : (
                  <p className="mb-2 text-base italic text-zinc-600 dark:text-zinc-400">Sin respuesta guardada.</p>
                )}
                <p className="text-lg text-zinc-800 dark:text-zinc-200">
                  <span className="font-semibold">Evidencia:</span> {hideName(example.evidence, example.studentName, exampleName(example.studentName))}
                </p>
              </li>
            ))}
          </ul>
        </div>
        <Explicaciones category={group.category} initial={saved} />
        <BotonesExplicado category={group.category} mark={mark} onChange={onTeachingChange} />
      </div>
    </details>
  );
}
