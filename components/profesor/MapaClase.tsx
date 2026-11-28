"use client";

import { useState } from "react";
import { Alumnito } from "@/components/ui/alumnito";
import { Kodee } from "@/components/ui/kodee";
import { CabeceraPanel } from "@/components/ui/cabecera-panel";
import { ISLA } from "@/components/ui/estilos";
import { IconoAviso, IconoFlecha } from "@/components/ui/iconos";
import { NEEDS_SUPPORT_MIN_STUCK, type ClassMap, type MapCell, type MapStudent } from "@/lib/clase/mapa";
import type { Apariencia } from "@/lib/alumnitos/apariencia";
import type { CellState } from "@/lib/types";
import { AnimoClase } from "./AnimoClase";
import { AtascadosSinAyuda } from "./AtascadosSinAyuda";
import { Anuncio, useAnuncio } from "./Anuncio";
import { connectionChange, countChange } from "./anuncios";
import { FichaAlumno } from "./FichaAlumno";
import { ControlesMapa, useMapRows } from "./OrdenMapa";
import { VistaEjercicio } from "./VistaEjercicio";
import { useProjectorMode, useStudentName } from "./modo-proyector";
import { useSessionExpired } from "./sesion";
import { REFRESH_MS, usePolling } from "./use-polling";

/** GET /api/clase/mapa also brings each student's alumnito (#214). */
type MapStudentLook = MapStudent & { appearance?: Apariencia };

type OpenFile = (student: MapStudent) => void;
/** Name or, in projector mode, stable alias. */
type NameOf = (student: MapStudent) => string;

const STATE_STYLE: Record<CellState, { label: string; symbol: string; className: string }> = {
  solved: { label: "Resuelto", symbol: "✓", className: "bg-emerald-700 text-white" },
  in_progress: { label: "Trabajando", symbol: "…", className: "bg-amber-300 text-zinc-950" },
  stuck: { label: "Atascado", symbol: "!", className: "bg-red-700 text-white" },
  not_started: { label: "Sin empezar", symbol: "", className: "bg-zinc-100 text-zinc-500 ring-1 ring-inset ring-zinc-300 dark:bg-white/[0.06] dark:text-zinc-400 dark:ring-white/10" },
};
const LEGEND_ORDER: CellState[] = ["stuck", "in_progress", "solved", "not_started"];

export function MapaClase() {
  const status = usePolling<ClassMap>("/api/clase/mapa");
  // The student whose file is open (from the map or from either list), or null.
  const [selected, setSelected] = useState<MapStudent | null>(null);
  // The exercise whose answers are open (a click on a column header, #154), or null.
  const [exercise, setExercise] = useState<{ id: string; title: string } | null>(null);
  const nameOf = useStudentName(status.kind === "ready" ? status.data.students.map((s) => s.id) : []);
  // For screen readers (#134): the refresh line is not a live region (it changes every
  // 3 s); only a change in «Necesitan apoyo» or in the connection is announced.
  const supportNews = useAnuncio(status.kind === "ready" ? status.data : null, (a, b) =>
    countChange("Necesitan apoyo", a.needsSupport.length, b.needsSupport.length),
  );
  // With the session expired the connection is fine: the alert bar says what happened (#161).
  const expired = useSessionExpired();
  const connectionNews = useAnuncio(status.kind === "ready" ? status.error && !expired : null, connectionChange);
  // Order and filter of the rows, chosen by the teacher and stable across refreshes (#140).
  const mapRows = useMapRows(status.kind === "ready" ? status.data : null, nameOf);

  if (status.kind === "loading") {
    return (
      <p className="text-2xl text-zinc-700 dark:text-zinc-300" role="status">
        {status.failed ? "No se puede conectar con el servidor. Reintentando…" : "Cargando el mapa de la clase…"}
      </p>
    );
  }

  const { data: map, updatedAt, error } = status;
  return (
    <div className="flex flex-col gap-5">
      <Anuncio text={supportNews} />
      <Anuncio text={connectionNews} />
      <Anuncio text={mapRows.news} />
      <p className="flex items-center gap-2.5 text-base text-zinc-700 dark:text-zinc-300">
        {/* Live or not, at a glance (the sentence says the same). Still: it never blinks. */}
        <span
          aria-hidden
          className={`size-2.5 shrink-0 rounded-full ${error ? "bg-amber-500 shadow-[0_0_0_4px] shadow-amber-500/25" : "bg-emerald-500 shadow-[0_0_0_4px] shadow-emerald-500/25"}`}
        />
        {error && expired
          ? `Sesión caducada: mostrando los datos de las ${formatTime(updatedAt, true)}.`
          : error
            ? `Sin conexión: mostrando los datos de las ${formatTime(updatedAt, true)}. Reintentando…`
            : // Hours and minutes: a clock ticking every 3 s distracts while the teacher talks (#160).
              `Se actualiza solo cada ${REFRESH_MS / 1000} s · última vez a las ${formatTime(updatedAt, false)}`}
        {error && !expired && <Kodee pose="patinando" size="sm" />}
      </p>

      {map.students.length === 0 ? (
        <EmptyState title="Todavía no ha entrado ningún alumno" kodee>
          Cuando un alumno escriba su nombre en la pantalla de inicio, aparecerá aquí con una casilla por ejercicio y
          verás en directo si va bien, si está trabajando o si se ha atascado.
        </EmptyState>
      ) : map.exercises.length === 0 ? (
        <EmptyState title="Todavía no hay ejercicios">
          Ya han entrado {map.students.length} alumnos, pero no hay ejercicios cargados. Cuando los haya, aparecerá
          una columna por ejercicio.
        </EmptyState>
      ) : (
        // On a wide screen the alerts go beside the map. Projected at 1280x720 and 125 %
        // (1024 px) they go above it: below, they were four screens down, past every row (#160).
        <div className="flex flex-col gap-6 xl:flex-row xl:items-start">
          <aside aria-label="Avisos" className="grid gap-4 md:grid-cols-2 xl:order-2 xl:w-80 xl:grid-cols-1">
            <div className="md:col-span-2 xl:col-span-1">
              <AtascadosSinAyuda onOpen={setSelected} nameOf={nameOf} />
            </div>
            <StudentList
              title="Necesitan apoyo"
              description={`Atascados en ${NEEDS_SUPPORT_MIN_STUCK} ejercicios o más`}
              students={map.needsSupport}
              empty="Nadie está atascado en varios ejercicios."
              accent="border-t-red-600 dark:border-t-red-400"
              icon={<IconoAviso />}
              tile="bg-red-100 text-red-700 dark:bg-red-400/15 dark:text-red-300"
              onOpen={setSelected}
              nameOf={nameOf}
            />
            <StudentList
              title="Van sobrados"
              description="Lo han resuelto todo a la primera o casi"
              students={map.ahead}
              empty="Nadie lo ha terminado todo todavía."
              accent="border-t-emerald-600 dark:border-t-emerald-400"
              // Neutral on purpose: this panel is projected, and a trophy next to names reads as a prize.
              icon={<IconoFlecha />}
              tile="bg-emerald-100 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300"
              onOpen={setSelected}
              nameOf={nameOf}
            />
            {/* «¿Cómo os ha ido?» (#218), under the alerts: whom to go to. */}
            <div className="md:col-span-2 xl:col-span-1">
              <AnimoClase onOpen={setSelected} nameOf={nameOf} />
            </div>
          </aside>
          <section aria-labelledby="mapa-titulo" className="min-w-0 flex-1">
            <h2 id="mapa-titulo" className="sr-only">
              Mapa de alumnos por ejercicio
            </h2>
            <ControlesMapa state={mapRows} />
            <Legend />
            <Grid map={map} rows={mapRows.rows} onOpen={setSelected} onOpenExercise={setExercise} nameOf={nameOf} />
          </section>
        </div>
      )}
      {exercise && (
        <VistaEjercicio
          key={exercise.id}
          exercise={exercise}
          nameOf={nameOf}
          onOpenStudent={setSelected}
          onClose={() => setExercise(null)}
        />
      )}
      {selected && <FichaAlumno key={selected.id} student={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

function Legend() {
  return (
    <ul className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-base text-zinc-900 dark:text-zinc-100" aria-label="Leyenda">
      {LEGEND_ORDER.map((state) => (
        <li key={state} className="flex items-center gap-2">
          <span
            aria-hidden
            className={`inline-flex h-6 w-6 items-center justify-center rounded-md text-sm font-bold ${STATE_STYLE[state].className}`}
          >
            {STATE_STYLE[state].symbol}
          </span>
          {STATE_STYLE[state].label}
        </li>
      ))}
      <li className="basis-full text-zinc-700 dark:text-zinc-300">
        El número es cuántas veces ha pulsado «Comprobar». Pulsa un nombre para ver su ficha, o un ejercicio para ver qué ha respondido la clase.
      </li>
    </ul>
  );
}

function Grid({
  map,
  rows,
  onOpen,
  onOpenExercise,
  nameOf,
}: {
  map: ClassMap;
  /** The students to draw, in order (#140). */
  rows: MapStudent[];
  onOpen: OpenFile;
  /** A click on a column header: what the class answered in that exercise (#154). */
  onOpenExercise: (exercise: { id: string; title: string }) => void;
  nameOf: NameOf;
}) {
  const projector = useProjectorMode();
  const cells = new Map<string, MapCell>(map.cells.map((c) => [`${c.studentId}/${c.exerciseId}`, c]));
  return (
    // relative: the screen-reader texts of the cells (absolute, sr-only) stay inside this
    // scroll box; without it they widened the whole page on a narrow screen (#134).
    <div className={`relative ${ISLA} overflow-x-auto`}>
      <table className="w-full border-separate border-spacing-1.5 bg-white text-lg dark:bg-[#1b1c20]">
        <caption className="sr-only">
          Estado de cada alumno en cada ejercicio y cuántas veces ha pulsado «Comprobar»
        </caption>
        <thead>
          <tr>
            <th scope="col" className="sticky left-0 bg-white px-3 py-2 text-left font-semibold text-zinc-950 dark:bg-[#1b1c20] dark:text-zinc-50">
              Alumno
            </th>
            {map.exercises.map((exercise, i) => (
              <th
                key={exercise.id}
                scope="col"
                className="min-w-20 px-0.5 py-1 text-center align-bottom font-semibold text-zinc-950 dark:text-zinc-50"
              >
                {/* A button: what the class answered in this exercise (#154). */}
                <button
                  type="button"
                  onClick={() => onOpenExercise({ id: exercise.id, title: exercise.title })}
                  title={`Ver qué ha respondido la clase en «${exercise.title}»`}
                  className="w-full rounded-md px-1 py-1 underline decoration-zinc-400 decoration-2 underline-offset-4 hover:bg-violet-50 hover:decoration-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-700 dark:decoration-zinc-500 dark:hover:bg-violet-400/10 dark:hover:decoration-violet-400 dark:focus-visible:ring-violet-400"
                >
                  <span className="block text-base text-zinc-600 dark:text-zinc-400">Ej. {i + 1}</span>
                  <span className="line-clamp-2 text-base leading-tight">{exercise.title}</span>
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((student) => (
            <tr key={student.id}>
              <th
                scope="row"
                className="sticky left-0 max-w-48 bg-white px-1 text-left text-lg font-semibold text-zinc-950 dark:bg-[#1b1c20] dark:text-zinc-50"
              >
                <span className="flex items-center gap-1.5">
                  {/* The alumnito (#214) only when not projecting: each student chose theirs, so on
                      the big screen it would say who is stuck even with the names hidden (#217). */}
                  <MapAlumnito student={student} hidden={projector} />
                  <StudentButton student={student} onOpen={onOpen} nameOf={nameOf} />
                </span>
              </th>
              {map.exercises.map((exercise) => {
                const cell = cells.get(`${student.id}/${exercise.id}`);
                const state = cell?.state ?? "not_started";
                const attempts = cell?.attempts ?? 0;
                const style = STATE_STYLE[state];
                return (
                  // The symbol is hidden from screen readers and its name is read instead
                  // («Atascado, 3 intentos»). Student and exercise come from the row and
                  // column headers, so they are not repeated in every cell (#134).
                  <td
                    key={exercise.id}
                    className={`h-12 rounded-lg text-center text-xl font-bold tabular-nums ${style.className}`}
                  >
                    {state === "not_started" ? (
                      <span className="sr-only">{style.label}</span>
                    ) : (
                      <>
                        <span aria-hidden className="mr-1">
                          {style.symbol}
                        </span>
                        <span className="sr-only">{style.label}, </span>
                        {attempts}
                        <span className="sr-only"> {attempts === 1 ? "intento" : "intentos"}</span>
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
  /** Colour of the top stripe (`border-t-…`), like the exercise cards of the student. */
  accent: string;
  icon: React.ReactNode;
  /** Colours of the icon tile. */
  tile: string;
  onOpen: OpenFile;
  nameOf: NameOf;
}) {
  return (
    <section className={`${ISLA} border-t-[3px] p-4 ${props.accent}`}>
      <CabeceraPanel icono={props.icon} tesela={props.tile} descripcion={props.description}>
        <h2 className="text-2xl font-bold text-zinc-950 dark:text-zinc-50">
          {props.title} <span className="tabular-nums text-zinc-600 dark:text-zinc-400">({props.students.length})</span>
        </h2>
      </CabeceraPanel>
      {props.students.length === 0 ? (
        <p className="text-lg text-zinc-700 dark:text-zinc-300">{props.empty}</p>
      ) : (
        <ul className="flex flex-wrap gap-x-1 text-lg font-medium text-zinc-950 dark:text-zinc-50 xl:flex-col">
          {props.students.map((s) => (
            <li key={s.id}>
              <StudentButton student={s} onOpen={props.onOpen} nameOf={props.nameOf} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** The student's alumnito next to the name, unless projecting. */
function MapAlumnito({ student, hidden }: { student: MapStudentLook; hidden: boolean }) {
  return !hidden && student.appearance ? <Alumnito apariencia={student.appearance} size="sm" /> : null;
}

/** A student's name that opens their file. */
function StudentButton({ student, onOpen, nameOf }: { student: MapStudent; onOpen: OpenFile; nameOf: NameOf }) {
  const name = nameOf(student);
  return (
    <button
      type="button"
      onClick={() => onOpen(student)}
      title={`Ver la ficha de ${name}`}
      className="block max-w-full truncate rounded-md px-2 py-1 text-left underline decoration-zinc-400 decoration-2 underline-offset-4 hover:bg-violet-50 hover:decoration-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-700 dark:decoration-zinc-500 dark:hover:bg-violet-400/10 dark:hover:decoration-violet-400 dark:focus-visible:ring-violet-400"
    >
      {name}
    </button>
  );
}

/** `kodee`: Kodee holding the sign of an empty class (#197). */
function EmptyState({ title, kodee = false, children }: { title: string; kodee?: boolean; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border-2 border-dashed border-zinc-400 bg-white p-10 text-center dark:border-white/20 dark:bg-[#1b1c20]">
      {kodee && <Kodee pose="sosteniendo" size="md" className="mb-3" />}
      <h2 className="mb-3 text-3xl font-bold text-zinc-950 dark:text-zinc-50">{title}</h2>
      <p className="mx-auto max-w-2xl text-xl text-zinc-700 dark:text-zinc-300">{children}</p>
    </div>
  );
}

function formatTime(date: Date, seconds: boolean): string {
  return date.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", second: seconds ? "2-digit" : undefined });
}
