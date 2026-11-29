"use client";

import { TextoConCodigo } from "@/components/ui/texto-con-codigo";
import { useId, useRef, useState, useSyncExternalStore } from "react";
import type { WorkGroupWithLooks } from "@/lib/clase/grupos-trabajo-servidor";
import { parseWorkGroupSize, projectableGroups, WORK_GROUP_SIZES, workGroupsText, type WorkGroupSize } from "@/lib/clase/grupos-trabajo";
import { Alumnito } from "@/components/ui/alumnito";
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, FOCO } from "@/components/ui/estilos";
import { Boton } from "./Boton";
import { useProjectorMode, useStudentName } from "./modo-proyector";
import { Seccion } from "./Seccion";
import { noteSession } from "./sesion";
import { useT } from "@/lib/i18n/cliente";

export const WORK_GROUPS_HEADING_ID = "grupos-trabajo-titulo";

type State =
  | { kind: "idle" }
  | { kind: "loading"; previous: Ready | null }
  | { kind: "error"; message: string; previous: Ready | null }
  | Ready;
type Ready = { kind: "ready"; seed: number; groups: WorkGroupWithLooks[] };

// The chosen size, for the whole session (#305): sessionStorage, read like an outside store.
const CLAVE_TAMANO = "radar.grupos.tamano";
const EVENTO_TAMANO = "radar:grupos-tamano";
function leerTamano(): WorkGroupSize {
  try {
    return parseWorkGroupSize(sessionStorage.getItem(CLAVE_TAMANO));
  } catch {
    return parseWorkGroupSize(null);
  }
}
function guardarTamano(size: WorkGroupSize) {
  try {
    sessionStorage.setItem(CLAVE_TAMANO, String(size));
  } catch {
    // Without storage: it lasts until the page reloads (see tamanoEnMemoria).
  }
  tamanoEnMemoria = size;
  window.dispatchEvent(new Event(EVENTO_TAMANO));
}
let tamanoEnMemoria: WorkGroupSize | null = null;
function suscribirTamano(aviso: () => void) {
  window.addEventListener(EVENTO_TAMANO, aviso);
  return () => window.removeEventListener(EVENTO_TAMANO, aviso);
}
const useTamano = () =>
  useSyncExternalStore(suscribirTamano, () => tamanoEnMemoria ?? leerTamano(), () => parseWorkGroupSize(null));

/**
 * «Hacer grupos de trabajo» (#217): groups of the size the teacher chooses (#305), 2–6, that mix someone who has solved an exercise with
 * classmates stuck in that same error. Asked once, on a click: it never changes by itself while
 * the teacher talks. With projector mode on: aliases, alumnitos and the exercise, never the note.
 */
export function GruposTrabajo() {
  const t = useT();
  const [state, setState] = useState<State>({ kind: "idle" });
  const [news, setNews] = useState("");
  const projector = useProjectorMode();
  const shown = state.kind === "ready" ? state : state.kind === "idle" ? null : state.previous;
  const nameOf = useStudentName(shown ? shown.groups.flatMap((g) => g.members.map((m) => m.id)) : []);
  const listRef = useRef<HTMLHeadingElement>(null);
  const size = useTamano();
  const sizeId = useId();

  async function make() {
    const previous = shown;
    setState({ kind: "loading", previous });
    setNews("");
    try {
      const res = await fetch(`/api/clase/grupos-trabajo?tamano=${size}`, { cache: "no-store" });
      noteSession(res);
      const body = (await res.json().catch(() => null)) as { seed?: number; groups?: WorkGroupWithLooks[]; error?: string } | null;
      if (!res.ok || !body?.groups) throw new Error(body?.error ?? t("profesor.trabajo.fallo"));
      setState({ kind: "ready", seed: body.seed ?? 0, groups: body.groups });
      setNews(t(body.groups.length === 1 ? "profesor.trabajo.hechoUno" : "profesor.trabajo.hechos", { n: body.groups.length }));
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
      await navigator.clipboard.writeText(workGroupsText(view, t));
      setNews(t("profesor.trabajo.copiada"));
    } catch {
      setNews(t("profesor.trabajo.noCopiar"));
    }
  }

  return (
    // Folded (#241): it is used once in a while, not all the time.
    <Seccion
      id={WORK_GROUPS_HEADING_ID}
      plegable
      titulo={t("profesor.secciones.gruposTrabajo")}
      ayuda={t("profesor.trabajo.ayuda")}
    >

      <div className="flex flex-wrap items-center gap-3">
        {/* How many in each group (#305): it applies the next time the groups are made. */}
        <span className="flex items-center gap-2">
          <label htmlFor={sizeId} className="text-base font-semibold text-zinc-800">
            {t("profesor.trabajo.tamano")}
          </label>
          <select
            id={sizeId}
            value={size}
            onChange={(e) => guardarTamano(parseWorkGroupSize(e.target.value))}
            className={`h-9 rounded-md border border-zinc-300 bg-white px-2 text-base font-semibold text-zinc-900 ${FOCO}`}
          >
            {WORK_GROUP_SIZES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </span>
        <Boton type="button" inactive={busy} onClick={make} className={`${shown ? BOTON_SECUNDARIO : BOTON_PRIMARIO} px-3 py-1.5 text-base`}>
          {shown ? t("profesor.trabajo.rehacer") : t("profesor.trabajo.hacer")}
        </Boton>
        {shown && view.length > 0 && (
          <Boton type="button" onClick={copy} className={`${BOTON_SECUNDARIO} px-3 py-1.5 text-base`}>
            {t("profesor.trabajo.copiar")}
          </Boton>
        )}
        <span role="status" className="text-base text-zinc-700">
          {busy ? t("profesor.trabajo.haciendo") : news}
        </span>
      </div>

      {state.kind === "error" && (
        <p role="alert" className="rounded-md bg-red-50 p-3 text-lg text-red-800 ring-1 ring-red-200">
          {state.message}
        </p>
      )}

      {shown && (
        <div className="flex flex-col gap-3">
          <h3 ref={listRef} tabIndex={-1} className="sr-only">
            {view.length === 0 ? t("profesor.trabajo.sinGrupos") : t("profesor.trabajo.nGrupos", { n: view.length })}
          </h3>
          {view.length === 0 ? (
            <p className="text-lg text-zinc-700">{t("profesor.trabajo.faltan")}</p>
          ) : (
            <ol className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {view.map((group, i) => {
                const note = projector ? null : shown.groups[i].note;
                return (
                  <li key={group.members.map((m) => m.id).join(" ")} className="flex flex-col gap-3 rounded-lg bg-zinc-50 p-4">
                    <p className="text-base font-semibold text-zinc-600">{t("profesor.trabajo.grupo", { n: i + 1 })}</p>
                    <ul className="flex flex-col gap-1.5" aria-label={t("profesor.trabajo.grupo", { n: i + 1 })}>
                      {group.members.map((m) => {
                        const look = looks.get(m.id);
                        return (
                          <li key={m.id} className="flex items-center gap-2 text-xl font-semibold text-zinc-950">
                            {look && <Alumnito apariencia={look} size="sm" />}
                            {m.name}
                          </li>
                        );
                      })}
                    </ul>
                    {group.exercise && (
                      <p className="text-lg text-zinc-900">
                        <span className="font-semibold">{t("profesor.trabajo.ejercicio")}</span> {group.exercise.title}
                      </p>
                    )}
                    {note && (
                      <p className="text-base text-zinc-700">
                        <span className="font-semibold">{t("profesor.trabajo.soloTi")}</span> <TextoConCodigo>{note}</TextoConCodigo>
                      </p>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      )}
    </Seccion>
  );
}
