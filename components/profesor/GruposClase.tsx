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
import { useT } from "@/lib/i18n/cliente";
import type { Clave, T } from "@/lib/i18n/tipos";
import { TextoConCodigo } from "@/components/ui/texto-con-codigo";

// This panel shows what happens in the class; it never tells the teacher what to do.

type SavedByCategory = Partial<Record<string, SavedExplanation>>;

/** `initialExplanations`: the latest saved proposal of each category, read on the server. */
export function GruposClase({ initialExplanations = {} }: { initialExplanations?: SavedByCategory }) {
  const t = useT();
  const status = usePolling<{ groups: ClassGroup[] }>("/api/clase/grupos");
  // «Lo he explicado» marks and their progress (#90), refreshed like the groups.
  const teaching = usePolling<{ marks: TeachingStatus[] }>("/api/clase/explicado");
  const marks = teaching.kind === "ready" ? teaching.data.marks : [];
  const markOf = (category: string) => marks.find((m) => m.category === category);
  // For screen readers: only what changed in a refresh (#134).
  const groupsNews = useAnuncio(status.kind === "ready" ? status.data : null, (a, b) =>
    groupChanges(sizes(a.groups), sizes(b.groups), t),
  );
  const expired = useSessionExpired();
  const marksNews = useAnuncio(teaching.kind === "ready" ? teaching.data : null, (a, b) => markChanges(a.marks, b.marks, t));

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
      titulo={<>{t("profesor.secciones.grupos")} {sorted && <Cuenta n={sorted.items.length} />}</>}
      ayuda={t("profesor.grupos.ayuda", { pct: Math.round(GROUP_MIN_CONFIDENCE * 100) })}
    >
      <Anuncio text={groupsNews} />
      <Anuncio text={marksNews} />
      {status.kind === "ready" && status.error && (
        <p className="flex items-center gap-3 text-base text-zinc-700">
          {!expired && <Kodee pose="patinando" size="sm" />}
          {expired ? t("profesor.grupos.caducada") : t("profesor.grupos.sinConexion")}
        </p>
      )}

      {status.kind === "loading" ? (
        <p className="text-xl text-zinc-700" role="status">
          {status.failed ? t("profesor.comun.sinServidor") : t("profesor.grupos.cargando")}
        </p>
      ) : !sorted || (sorted.items.length === 0 && emptied.length === 0) ? (
        <p className="text-lg text-zinc-700">
          {t("profesor.grupos.vacio")}
        </p>
      ) : (
        // A list with dividers, not cards (#241): the number and the idea, and the rest when opened.
        <ul className="flex flex-col divide-y divide-zinc-200 border-y border-zinc-200">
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

/**
 * «6 alumnes» and «creuen que `range(n)` inclou `n`» (#311): the card reads as a sentence, with the
 * plural right. `que` is null for an error without a sentence of its own (then its name).
 */
export function fraseGrupo(category: string, n: number, t: T): { quien: string; que: string | null } {
  const forma = n === 1 ? "uno" : "varios";
  const clave = `profesor.grupos.frase.${category}.${forma}` as Clave;
  const que = t(clave);
  return { quien: t(`profesor.grupos.quien.${forma}`, { n }), que: que === clave ? null : que };
}

const sizes = (groups: ClassGroup[]) => groups.map((g) => ({ category: g.category, name: g.name, size: g.students.length }));

/** How long the number of a card stays highlighted after it changes. */
const FLASH_MS = 2000;

/** An explained group nobody is in any more. */
function EmptiedCard({ mark, onTeachingChange }: { mark: TeachingStatus; onTeachingChange: () => void }) {
  const t = useT();
  return (
    <div className="flex flex-col gap-2 px-2 py-3">
      <span className="text-xl font-semibold leading-tight text-zinc-950">
        <TextoConCodigo>{mark.name}</TextoConCodigo> <span className="text-base font-normal text-zinc-600">{t("profesor.grupos.yaNadie")}</span>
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
  const t = useT();
  // Examples only carry the name: find the student to show the same alias as everywhere else.
  const exampleName = (studentName: string) => {
    const student = group.students.find((s) => s.name === studentName);
    // Not found: an unknown id gives «Alumno» in projector mode, never the real name.
    return nameOf(student ?? { id: "", name: studentName });
  };
  const count = group.students.length;
  const frase = fraseGrupo(group.category, count, t);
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
      <summary className="flex cursor-pointer list-none items-center gap-4 rounded-md px-2 py-3 transition-colors hover:bg-zinc-50 [&::-webkit-details-marker]:hidden">
        {/* A sentence (#311): «**6 alumnes** creuen que `range(n)` inclou `n`», the number stands out. */}
        <span className="flex-1">
          <span className="block text-xl leading-snug text-balance text-zinc-950">
            <span ref={countRef} className="inline-block font-bold whitespace-nowrap tabular-nums text-sky-800">
              {frase.quien}
            </span>{" "}
            <TextoConCodigo>{frase.que ?? group.name}</TextoConCodigo>
          </span>
          {mark && <ResumenExplicado mark={mark} />}
        </span>
        {/* The same chevron as every folded block of the app (#258). */}
        <span aria-hidden className="text-zinc-600 group-open/grupo:rotate-180 motion-safe:transition-transform">
          ▾
        </span>
      </summary>

      <div className="flex flex-col gap-4 px-2 pt-1 pb-5 sm:pl-18">
        <p className="text-lg text-zinc-900">
          <span className="font-semibold">{t("profesor.grupos.quienes")}</span> {group.students.map(nameOf).join(", ")}
        </p>
        <div>
          <h3 className="mb-2 text-lg font-semibold text-zinc-950">
            {group.examples.length === 1 ? t("profesor.grupos.ejemplo") : t("profesor.grupos.ejemplos")}
          </h3>
          <ul className="flex flex-col gap-3">
            {group.examples.map((example, i) => (
              <li key={i} className="rounded-lg bg-zinc-50 p-4">
                <p className="mb-2 text-lg font-semibold text-zinc-950">{exampleName(example.studentName)}</p>
                {example.answer ? (
                  <pre className="mb-2 overflow-x-auto rounded-md border border-zinc-300 bg-zinc-50 p-3 font-(family-name:--font-codigo) [font-variant-ligatures:none] text-base text-zinc-900">
                    {example.answer}
                  </pre>
                ) : (
                  <p className="mb-2 text-base italic text-zinc-600">{t("profesor.grupos.sinRespuesta")}</p>
                )}
                <p className="text-lg text-zinc-800">
                  <span className="font-semibold">{t("profesor.grupos.evidencia")}</span>{" "}
                  <TextoConCodigo>{hideName(example.evidence, example.studentName, exampleName(example.studentName))}</TextoConCodigo>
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
