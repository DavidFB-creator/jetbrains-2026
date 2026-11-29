"use client";

import { BOTON_SECUNDARIO, CAMPO } from "@/components/ui/estilos";
import { useState } from "react";
import type { ClassMap, MapStudent } from "@/lib/clase/mapa";
import { Boton } from "./Boton";
import { useT } from "@/lib/i18n/cliente";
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
  const t = useT();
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
  const countText = (n: number) => t("profesor.orden.cuenta", { n, total: students.length });

  return {
    rows,
    view,
    total: students.length,
    moved: rowsThatWouldMove(rowsIds, fresh),
    news,
    choose: (sort) => {
      const list = view.onlyStuck ? withStuck(sortStudents(students, stats, sort, nameOf), stats) : students;
      update({ ...view, sort }, t("profesor.orden.ordenado", { orden: t(SORT_LABEL[sort]), cuenta: countText(list.length) }));
    },
    setOnlyStuck: (on) => {
      const n = on ? withStuck(sorted, stats).length : students.length;
      update(
        { ...view, onlyStuck: on },
        on ? t("profesor.orden.soloAtascado", { cuenta: countText(n) }) : t("profesor.orden.todos", { cuenta: countText(n) }),
      );
    },
    reorder: () => {
      setShown(null);
      setNews(t("profesor.orden.reordenado", { orden: t(SORT_LABEL[view.sort]), cuenta: countText(fresh.length) }));
    },
  };
}

/** «Ordenar por», «Solo con algún atascado» and «Reordenar», above the map. */
export function ControlesMapa({ state }: { state: MapRows }) {
  const t = useT();
  const { view, moved, rows, total } = state;
  return (
    // No card around it (#241): one row over the map.
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-base">
      <label className="flex items-center gap-2">
        <span className="font-medium whitespace-nowrap text-zinc-800">{t("profesor.orden.ordenarPor")}</span>
        <select
          value={view.sort}
          onChange={(e) => state.choose(e.target.value as MapSort)}
          className={`${CAMPO} text-base`}
        >
          {MAP_SORTS.map((sort) => (
            <option key={sort} value={sort}>
              {t(SORT_LABEL[sort])}
            </option>
          ))}
        </select>
      </label>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={view.onlyStuck}
          onChange={(e) => state.setOnlyStuck(e.target.checked)}
          className="h-5 w-5 accent-sky-700"
        />
        <span className="text-zinc-950">{t("profesor.orden.soloCheck")}</span>
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <Boton
          type="button"
          inactive={moved === 0}
          onClick={state.reorder}
          aria-describedby="mapa-reordenar"
          className={`${BOTON_SECUNDARIO} px-3 py-1.5 text-base aria-disabled:cursor-not-allowed aria-disabled:opacity-55`}
        >
          {t("profesor.orden.reordenar")}
        </Boton>
        <span id="mapa-reordenar" className="text-base text-zinc-700">
          {moved === 0
            ? t("profesor.orden.alDia")
            : t(moved === 1 ? "profesor.orden.filaUno" : "profesor.orden.filas", { n: moved })}
        </span>
      </div>
      {view.onlyStuck && (
        <p className="w-full text-base text-zinc-700">
          {t("profesor.orden.seMuestran", { n: rows.length, total })}
        </p>
      )}
    </div>
  );
}
