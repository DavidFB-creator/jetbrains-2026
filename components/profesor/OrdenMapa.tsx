"use client";

import { useState } from "react";
import type { ClassMap, MapStudent } from "@/lib/clase/mapa";
import { Boton } from "./Boton";
import {
  MAP_SORTS,
  parseMapView,
  rowStats,
  rowsThatWouldMove,
  SORT_LABEL,
  sortStudents,
  stableRows,
  withStuck,
  type MapSort,
} from "./orden-mapa";

const VIEW_KEY = "radar:orden-mapa";
type View = { sort: MapSort; onlyStuck: boolean };

function readView(): View {
  if (typeof window === "undefined") return parseMapView(null);
  try {
    return parseMapView(window.localStorage.getItem(VIEW_KEY));
  } catch {
    return parseMapView(null); // blocked storage: works, just without memory
  }
}

function saveView(view: View) {
  try {
    window.localStorage.setItem(VIEW_KEY, JSON.stringify(view));
  } catch {
    // Same as above.
  }
}

export type MapRows = {
  rows: MapStudent[];
  view: View;
  total: number;
  /** Rows on screen that would move (or leave) with «Reordenar». */
  moved: number;
  /** One sentence for screen readers after the teacher changes the order or the filter. */
  news: string;
  choose: (sort: MapSort) => void;
  setOnlyStuck: (on: boolean) => void;
  reorder: () => void;
};

/**
 * The rows of the map in the chosen order (#140). The order only changes when the
 * teacher asks (the selector, the filter or «Reordenar»): a refresh never makes a
 * row jump. The choice is remembered in this browser.
 */
export function useMapRows(map: ClassMap | null, nameOf: (s: MapStudent) => string): MapRows {
  // Read in the browser only: on the server (and while loading) the map is not drawn.
  const [view, setView] = useState<View>(readView);
  const [shown, setShown] = useState<string[] | null>(null);
  // What the rows on screen were sorted for. When it changes, they are sorted again:
  // the choice, the filter and, sorting by name, the names shown (aliases arrive a
  // moment after projector mode turns on, and the order must follow them, #106).
  const [basis, setBasis] = useState("");
  const [news, setNews] = useState("");

  const students = map?.students ?? [];
  const stats = map ? rowStats(map) : new Map();
  const sorted = sortStudents(students, stats, view.sort, nameOf);
  const fresh = view.onlyStuck ? withStuck(sorted, stats) : sorted;
  const nextBasis = `${view.sort}|${view.onlyStuck}|${view.sort === "nombre" ? students.map(nameOf).join("\n") : ""}`;

  // State derived from the previous render (React's pattern): no effect, no extra frame.
  let current = shown;
  if (map && nextBasis !== basis) {
    setBasis(nextBasis);
    current = null;
  }
  const rowsIds = map ? stableRows(current, fresh, new Set(students.map((s) => s.id))) : [];
  if (map && (current === null || rowsIds.length !== current.length || rowsIds.some((id, i) => id !== current[i]))) {
    setShown(rowsIds);
  }

  const byId = new Map(students.map((s) => [s.id, s]));
  const rows = rowsIds.map((id) => byId.get(id)).filter((s): s is MapStudent => s !== undefined);

  const update = (next: View, sentence: string) => {
    saveView(next);
    setView(next);
    setNews(sentence);
  };
  const countText = (n: number) => `se muestran ${n} de ${students.length} alumnos`;

  return {
    rows,
    view,
    total: students.length,
    moved: rowsThatWouldMove(rowsIds, fresh),
    news,
    choose: (sort) => {
      const list = view.onlyStuck ? withStuck(sortStudents(students, stats, sort, nameOf), stats) : students;
      update({ ...view, sort }, `Ordenado por «${SORT_LABEL[sort]}»: ${countText(list.length)}.`);
    },
    setOnlyStuck: (on) => {
      const n = on ? withStuck(sorted, stats).length : students.length;
      update(
        { ...view, onlyStuck: on },
        on ? `Solo con algún atascado: ${countText(n)}.` : `Todos los alumnos: ${countText(n)}.`,
      );
    },
    reorder: () => {
      setShown(null);
      setNews(`Reordenado por «${SORT_LABEL[view.sort]}»: ${countText(fresh.length)}.`);
    },
  };
}

/** «Ordenar por», «Solo con algún atascado» and «Reordenar», above the map. */
export function ControlesMapa({ state }: { state: MapRows }) {
  const { view, moved, rows, total } = state;
  return (
    <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl bg-white px-4 py-2 text-base ring-1 ring-zinc-300 dark:bg-[#1b1c20] dark:ring-white/10">
      <label className="flex items-center gap-2">
        <span className="font-medium text-zinc-800 dark:text-zinc-200">Ordenar por</span>
        <select
          value={view.sort}
          onChange={(e) => state.choose(e.target.value as MapSort)}
          className="rounded-md bg-white px-2 py-1 text-base text-zinc-950 ring-1 ring-zinc-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-700 dark:bg-[#1b1c20] dark:text-zinc-50 dark:ring-white/20 dark:focus-visible:ring-violet-400"
        >
          {MAP_SORTS.map((sort) => (
            <option key={sort} value={sort}>
              {SORT_LABEL[sort]}
            </option>
          ))}
        </select>
      </label>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={view.onlyStuck}
          onChange={(e) => state.setOnlyStuck(e.target.checked)}
          className="h-5 w-5 accent-violet-700 dark:accent-violet-400"
        />
        <span className="text-zinc-950 dark:text-zinc-50">Solo con algún atascado</span>
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <Boton
          type="button"
          inactive={moved === 0}
          onClick={state.reorder}
          aria-describedby="mapa-reordenar"
          className="rounded-md bg-white px-3 py-1.5 text-base font-semibold text-violet-800 ring-1 ring-violet-700 hover:bg-violet-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 dark:bg-[#1b1c20] dark:text-violet-300 dark:ring-violet-400 dark:hover:bg-violet-400/10"
        >
          Reordenar
        </Boton>
        <span id="mapa-reordenar" className="text-base text-zinc-700 dark:text-zinc-300">
          {moved === 0
            ? "El orden está al día"
            : `${moved} ${moved === 1 ? "fila cambiaría" : "filas cambiarían"} de sitio`}
        </span>
      </div>
      {view.onlyStuck && (
        <p className="w-full text-base text-zinc-700 dark:text-zinc-300">
          Se muestran {rows.length} de {total} alumnos.
        </p>
      )}
    </div>
  );
}
