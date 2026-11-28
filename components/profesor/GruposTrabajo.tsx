"use client";

import { useRef, useState } from "react";
import type { WorkGroupWithLooks } from "@/lib/clase/grupos-trabajo-servidor";
import { projectableGroups, workGroupsText } from "@/lib/clase/grupos-trabajo";
import { Alumnito } from "@/components/ui/alumnito";
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, ISLA, TESELA_SECCION } from "@/components/ui/estilos";
import { IconoGrupo } from "@/components/ui/iconos";
import { Boton } from "./Boton";
import { useProjectorMode, useStudentName } from "./modo-proyector";
import { noteSession } from "./sesion";

export const WORK_GROUPS_HEADING_ID = "grupos-trabajo-titulo";

type State =
  | { kind: "idle" }
  | { kind: "loading"; previous: Ready | null }
  | { kind: "error"; message: string; previous: Ready | null }
  | Ready;
type Ready = { kind: "ready"; seed: number; groups: WorkGroupWithLooks[] };

/**
 * «Hacer grupos de trabajo» (#217): groups of 2–4 that mix someone who has solved an exercise with
 * classmates stuck in that same error. Asked once, on a click: it never changes by itself while
 * the teacher talks. With projector mode on: aliases, alumnitos and the exercise, never the note.
 */
export function GruposTrabajo() {
  const [state, setState] = useState<State>({ kind: "idle" });
  const [news, setNews] = useState("");
  const projector = useProjectorMode();
  const shown = state.kind === "ready" ? state : state.kind === "idle" ? null : state.previous;
  const nameOf = useStudentName(shown ? shown.groups.flatMap((g) => g.members.map((m) => m.id)) : []);
  const listRef = useRef<HTMLHeadingElement>(null);

  async function make() {
    const previous = shown;
    setState({ kind: "loading", previous });
    setNews("");
    try {
      const res = await fetch("/api/clase/grupos-trabajo", { cache: "no-store" });
      noteSession(res);
      const body = (await res.json().catch(() => null)) as { seed?: number; groups?: WorkGroupWithLooks[]; error?: string } | null;
      if (!res.ok || !body?.groups) throw new Error(body?.error ?? "No se han podido hacer los grupos de trabajo.");
      setState({ kind: "ready", seed: body.seed ?? 0, groups: body.groups });
      setNews(`${body.groups.length} ${body.groups.length === 1 ? "grupo hecho" : "grupos hechos"}.`);
      // The first time, the button turns into «Rehacer»: take the focus to the list.
      if (!previous) requestAnimationFrame(() => listRef.current?.focus());
    } catch (e) {
      setState({ kind: "error", message: (e as Error).message, previous });
    }
  }

  // What is shown (and copied): with projector mode on, aliases sorted by alias.
  const view = shown ? projectableGroups(shown.groups, nameOf) : [];
  const looks = new Map(shown?.groups.flatMap((g) => g.members.map((m) => [m.id, m.appearance] as const)) ?? []);
  const busy = state.kind === "loading";

  async function copy() {
    try {
      await navigator.clipboard.writeText(workGroupsText(view));
      setNews("Lista copiada.");
    } catch {
      setNews("No se ha podido copiar: el navegador no lo permite.");
    }
  }

  return (
    <section aria-labelledby={WORK_GROUPS_HEADING_ID} className="flex flex-col gap-4">
      <header className="flex items-start gap-4">
        <span aria-hidden className={TESELA_SECCION}>
          <IconoGrupo className="size-6" />
        </span>
        <div>
          <h2 id={WORK_GROUPS_HEADING_ID} tabIndex={-1} className="text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
            Grupos de trabajo
          </h2>
          <p className="mt-1 text-lg text-zinc-700 dark:text-zinc-300">
            Grupos de 2 a 4 para trabajar juntos: quien ya ha resuelto un ejercicio con compañeros que se han atascado
            en ese mismo error. Los demás, al azar.
          </p>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <Boton type="button" inactive={busy} onClick={make} className={`${shown ? BOTON_SECUNDARIO : BOTON_PRIMARIO} px-4 py-2 text-lg`}>
          {shown ? "Rehacer" : "Hacer grupos de trabajo"}
        </Boton>
        {shown && view.length > 0 && (
          <Boton type="button" onClick={copy} className={`${BOTON_SECUNDARIO} px-4 py-2 text-lg`}>
            Copiar
          </Boton>
        )}
        <span role="status" className="text-base text-zinc-700 dark:text-zinc-300">
          {busy ? "Haciendo los grupos…" : news}
        </span>
      </div>

      {state.kind === "error" && (
        <p role="alert" className="rounded-md bg-red-50 p-3 text-lg text-red-800 ring-1 ring-red-200 dark:bg-red-400/10 dark:text-red-200 dark:ring-red-400/30">
          {state.message}
        </p>
      )}

      {shown && (
        <div className="flex flex-col gap-3">
          <h3 ref={listRef} tabIndex={-1} className="sr-only">
            {view.length === 0 ? "Sin grupos" : `${view.length} grupos de trabajo`}
          </h3>
          {view.length === 0 ? (
            <p className="text-lg text-zinc-700 dark:text-zinc-300">Hacen falta al menos 2 alumnos para hacer grupos.</p>
          ) : (
            <ol className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {view.map((group, i) => {
                const note = projector ? null : shown.groups[i].note;
                return (
                  <li key={group.members.map((m) => m.id).join(" ")} className={`${ISLA} flex flex-col gap-3 p-4`}>
                    <p className="text-base font-semibold text-zinc-600 dark:text-zinc-400">Grupo {i + 1}</p>
                    <ul className="flex flex-col gap-1.5" aria-label={`Grupo ${i + 1}`}>
                      {group.members.map((m) => {
                        const look = looks.get(m.id);
                        return (
                          <li key={m.id} className="flex items-center gap-2 text-xl font-semibold text-zinc-950 dark:text-zinc-50">
                            {look && <Alumnito apariencia={look} size="sm" />}
                            {m.name}
                          </li>
                        );
                      })}
                    </ul>
                    {group.exercise && (
                      <p className="text-lg text-zinc-900 dark:text-zinc-100">
                        <span className="font-semibold">Ejercicio:</span> {group.exercise.title}
                      </p>
                    )}
                    {note && (
                      <p className="rounded-md bg-violet-50 p-2.5 text-base text-zinc-900 ring-1 ring-violet-200 dark:bg-violet-400/10 dark:text-zinc-100 dark:ring-violet-400/30">
                        <span className="font-semibold">Solo para ti:</span> {note}
                      </p>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      )}
    </section>
  );
}
