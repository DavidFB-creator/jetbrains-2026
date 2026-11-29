"use client";

import { useState } from "react";
import { Alumnito } from "@/components/ui/alumnito";
import { Kodee } from "@/components/ui/kodee";
import { ISLA } from "@/components/ui/estilos";
import { NEEDS_SUPPORT_MIN_STUCK, type ClassMap, type MapCell, type MapStudent } from "@/lib/clase/mapa";
import type { Apariencia } from "@/lib/alumnitos/apariencia";
import type { CellState } from "@/lib/types";
import { AnimoClase } from "./AnimoClase";
import { AtascadosSinAyuda } from "./AtascadosSinAyuda";
import { Anuncio, useAnuncio } from "./Anuncio";
import { connectionChange, countChange } from "./anuncios";
import { FichaAlumno } from "./FichaAlumno";
import { ManosLevantadas } from "./ManosLevantadas";
import { ControlesMapa, useMapRows } from "./OrdenMapa";
import { VistaEjercicio } from "./VistaEjercicio";
import { useProjectorMode, useStudentName } from "./modo-proyector";
import { Cuenta, Seccion } from "./Seccion";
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
    <div className="flex flex-col gap-10">
      <Anuncio text={supportNews} />
      <Anuncio text={connectionNews} />
      <Anuncio text={mapRows.news} />

      {map.students.length === 0 ? (
        <EmptyState title="Todavía no ha entrado ningún alumno" kodee>
          Cuando un alumno escriba su nombre en la pantalla de inicio, aparecerá aquí con una casilla por ejercicio y
          verás en directo si va bien, si está trabajando o si se ha atascado.
        </EmptyState>
      ) : (
        <>
          {/* «Ahora» (#241): whom to go to, in text and before the map. Also at 1024 px, projected:
              below the map they were screens away, past every row (#160). */}
          {/* Two columns: the long list on the right, the three short ones stacked on the left. The last
              row is 1fr so a long right column does not spread the left ones apart. */}
          <div className="grid items-start gap-x-12 gap-y-8 md:grid-cols-2 md:grid-rows-[auto_auto_1fr]">
            <ManosLevantadas />
            <div className="md:col-start-2 md:row-span-3 md:row-start-1">
              <AtascadosSinAyuda onOpen={setSelected} nameOf={nameOf} />
            </div>
            <StudentList
              id="apoyo-titulo"
              title="Necesitan apoyo"
              description={`Atascados en ${NEEDS_SUPPORT_MIN_STUCK} ejercicios o más.`}
              students={map.needsSupport}
              empty="Nadie está atascado en varios ejercicios."
              onOpen={setSelected}
              nameOf={nameOf}
            />
            <StudentList
              id="sobrados-titulo"
              title="Van sobrados"
              description="Lo han resuelto todo a la primera o casi. Puedes darles un reto extra."
              students={map.ahead}
              empty="Nadie lo ha terminado todo todavía."
              onOpen={setSelected}
              nameOf={nameOf}
            />
          </div>

          {map.exercises.length === 0 ? (
            <EmptyState title="Todavía no hay ejercicios">
              Ya han entrado {map.students.length} alumnos, pero no hay ejercicios cargados. Cuando los haya, aparecerá
              una columna por ejercicio.
            </EmptyState>
          ) : (
            <Seccion
              id="mapa-titulo"
              titulo="Alumno por ejercicio"
              ayuda="El número es cuántas veces ha pulsado «Comprobar». Pulsa un nombre para ver su ficha, o un ejercicio para ver qué ha respondido la clase."
              acciones={<Refresco error={error} expired={expired} updatedAt={updatedAt} />}
            >
              <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2">
                <ControlesMapa state={mapRows} />
                <Legend />
              </div>
              <Grid map={map} rows={mapRows.rows} onOpen={setSelected} onOpenExercise={setExercise} nameOf={nameOf} />
            </Seccion>
          )}

          {/* «¿Cómo os ha ido?» (#218), folded: whom to go to, but not urgent. */}
          <AnimoClase onOpen={setSelected} nameOf={nameOf} />
        </>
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

/** Live or not, in a few words (#241: it was a full sentence). Not a live region: it changes every 3 s. */
function Refresco({ error, expired, updatedAt }: { error: boolean; expired: boolean; updatedAt: Date }) {
  return (
    <p
      className="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400"
      title={error ? undefined : `Se actualiza solo cada ${REFRESH_MS / 1000} s`}
    >
      {/* Still: it never blinks. */}
      <span aria-hidden className={`size-2 shrink-0 rounded-full ${error ? "bg-amber-500" : "bg-emerald-500"}`} />
      {error && expired
        ? `Sesión caducada: datos de las ${formatTime(updatedAt, true)}`
        : error
          ? `Sin conexión: datos de las ${formatTime(updatedAt, true)}. Reintentando…`
          : // Hours and minutes: a clock ticking every 3 s distracts while the teacher talks (#160).
            `Al día · ${formatTime(updatedAt, false)}`}
      {error && !expired && <Kodee pose="patinando" size="sm" />}
    </p>
  );
}

function Legend() {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-base text-zinc-800 dark:text-zinc-200" aria-label="Leyenda">
      {LEGEND_ORDER.map((state) => (
        <li key={state} className="flex items-center gap-1.5">
          <span
            aria-hidden
            className={`inline-flex size-5 items-center justify-center rounded text-xs font-bold ${STATE_STYLE[state].className}`}
          >
            {STATE_STYLE[state].symbol}
          </span>
          {STATE_STYLE[state].label}
        </li>
      ))}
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
                  className="w-full rounded-md px-1 py-1 underline decoration-zinc-400 decoration-2 underline-offset-4 hover:bg-sky-50 hover:decoration-sky-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 dark:decoration-zinc-500 dark:hover:bg-sky-400/10 dark:hover:decoration-sky-400 dark:focus-visible:ring-sky-400"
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
  id: string;
  title: string;
  /** What the list is: behind the «?» of its heading (#241). */
  description: string;
  students: MapStudent[];
  empty: string;
  onOpen: OpenFile;
  nameOf: NameOf;
}) {
  return (
    <Seccion id={props.id} titulo={<>{props.title} <Cuenta n={props.students.length} /></>} ayuda={props.description}>
      {props.students.length === 0 ? (
        <p className="text-lg text-zinc-700 dark:text-zinc-300">{props.empty}</p>
      ) : (
        <ul className="-ml-2 flex flex-wrap gap-x-1 text-lg font-medium text-zinc-950 dark:text-zinc-50">
          {props.students.map((s) => (
            <li key={s.id}>
              <StudentButton student={s} onOpen={props.onOpen} nameOf={props.nameOf} />
            </li>
          ))}
        </ul>
      )}
    </Seccion>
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
      className="block max-w-full truncate rounded-md px-2 py-1 text-left underline decoration-zinc-400 decoration-2 underline-offset-4 hover:bg-sky-50 hover:decoration-sky-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 dark:decoration-zinc-500 dark:hover:bg-sky-400/10 dark:hover:decoration-sky-400 dark:focus-visible:ring-sky-400"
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
