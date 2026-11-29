"use client";

import { useEffect, useState } from "react";
import { Kodee, type KodeePose } from "@/components/ui/kodee";
import { NEEDS_SUPPORT_MIN_STUCK, type ClassMap, type MapCell, type MapStudent } from "@/lib/clase/mapa";
import type { Apariencia } from "@/lib/alumnitos/apariencia";
import type { CellState } from "@/lib/types";
import { useIdioma, useT } from "@/lib/i18n/cliente";
import { LOCALE, type Idioma } from "@/lib/i18n/idiomas";
import type { Clave } from "@/lib/i18n/tipos";
import { ConAlumnito, Vacio, type AparienciaDe } from "./Alumno";
import { AnimoClase } from "./AnimoClase";
import { AtascadosSinAyuda } from "./AtascadosSinAyuda";
import { Anuncio, useAnuncio } from "./Anuncio";
import { publicarAlumnos } from "./LineaClase";
import { connectionChange, countChange } from "./anuncios";
import { FichaAlumno } from "./FichaAlumno";
import { ManosLevantadas } from "./ManosLevantadas";
import { ControlesMapa, useMapRows } from "./OrdenMapa";
import { VistaEjercicio } from "./VistaEjercicio";
import { useStudentName } from "./modo-proyector";
import { Cuenta, Seccion } from "./Seccion";
import { useSessionExpired } from "./sesion";
import { REFRESH_MS, usePolling } from "./use-polling";

/** GET /api/clase/mapa also brings each student's alumnito (#214). */
type MapStudentLook = MapStudent & { appearance?: Apariencia };

type OpenFile = (student: MapStudent) => void;
/** Name or, in projector mode, stable alias. */
type NameOf = (student: MapStudent) => string;

// Colours only, no symbols, and readable with colour blindness (#310). The palette is Okabe-Ito's,
// with very different lightnesses, and each state has a second cue that is not the hue, so the four
// can be told apart in greyscale too:
// - solved: filled blue (#0072B2), white number (5.19:1);
// - working: very light orange with a thick dark orange border (#B36B00, 4.18:1 on the table);
// - stuck: filled very dark vermilion (#8A2D00, white number 8.55:1) with a white frame inside;
// - not started: empty, with a grey outline (#71717A, 4.83:1).
// Each cell still says its state to screen readers.
const STATE_STYLE: Record<CellState, { label: Clave; className: string }> = {
  solved: { label: "profesor.mapa.estado.solved", className: "bg-[#0072B2] text-white" },
  in_progress: { label: "profesor.mapa.estado.in_progress", className: "border-[3px] border-[#B36B00] bg-[#FFF1D6] text-zinc-950" },
  stuck: { label: "profesor.mapa.estado.stuck", className: "bg-[#8A2D00] text-white outline-2 -outline-offset-4 outline-white" },
  not_started: { label: "profesor.mapa.estado.not_started", className: "border border-[#71717A] bg-white" },
};
const LEGEND_ORDER: CellState[] = ["stuck", "in_progress", "solved", "not_started"];

export function MapaClase() {
  const t = useT();
  const status = usePolling<ClassMap>("/api/clase/mapa");
  // The student whose file is open (from the map or from either list), or null.
  const [selected, setSelected] = useState<MapStudent | null>(null);
  // The exercise whose answers are open (a click on a column header, #154), or null.
  const [exercise, setExercise] = useState<{ id: string; title: string } | null>(null);
  const nameOf = useStudentName(status.kind === "ready" ? status.data.students.map((s) => s.id) : []);
  // For screen readers (#134): the refresh line is not a live region (it changes every
  // 3 s); only a change in «Necesitan apoyo» or in the connection is announced.
  const supportNews = useAnuncio(status.kind === "ready" ? status.data : null, (a, b) =>
    countChange(t("profesor.secciones.apoyo"), a.needsSupport.length, b.needsSupport.length, t),
  );
  // With the session expired the connection is fine: the alert bar says what happened (#161).
  const expired = useSessionExpired();
  const connectionNews = useAnuncio(status.kind === "ready" ? status.error && !expired : null, (a, b) => connectionChange(a, b, t));
  // Order and filter of the rows, chosen by the teacher and stable across refreshes (#140).
  const mapRows = useMapRows(status.kind === "ready" ? status.data : null, nameOf);
  // How many students there are, for the line under the page title (#258): no second request.
  const studentCount = status.kind === "ready" ? status.data.students.length : null;
  useEffect(() => publicarAlumnos(studentCount), [studentCount]);

  if (status.kind === "loading") {
    return (
      <p className="text-2xl text-zinc-700" role="status">
        {status.failed ? t("profesor.mapa.sinServidor") : t("profesor.mapa.cargando")}
      </p>
    );
  }

  const { data: map, updatedAt, error } = status;
  const looks = new Map(map.students.map((s) => [s.id, (s as MapStudentLook).appearance]));
  const aparienciaDe: AparienciaDe = (id) => looks.get(id);
  return (
    <div className="flex flex-col gap-6">
      <Anuncio text={supportNews} />
      <Anuncio text={connectionNews} />
      <Anuncio text={mapRows.news} />

      {map.students.length === 0 ? (
        <EmptyState title={t("profesor.mapa.vacioTitulo")} kodee>
          {t("profesor.mapa.vacioTexto")}
        </EmptyState>
      ) : (
        <>
          {/* «Ahora» (#241): whom to go to, in text and before the map. Also at 1024 px, projected:
              below the map they were screens away, past every row (#160). */}
          {/* Two columns: the long list on the right, the three short ones stacked on the left. The last
              row is 1fr so a long right column does not spread the left ones apart. */}
          <div className="grid items-start gap-4 md:grid-cols-2 md:grid-rows-[auto_auto_1fr] lg:gap-5">
            <ManosLevantadas aparienciaDe={aparienciaDe} />
            <div className="md:col-start-2 md:row-span-3 md:row-start-1">
              <AtascadosSinAyuda onOpen={setSelected} nameOf={nameOf} aparienciaDe={aparienciaDe} />
            </div>
            <StudentList
              id="apoyo-titulo"
              title={t("profesor.secciones.apoyo")}
              description={t("profesor.mapa.apoyoTexto", { n: NEEDS_SUPPORT_MIN_STUCK })}
              students={map.needsSupport}
              empty={t("profesor.mapa.apoyoVacio")}
              pose="relajado"
              onOpen={setSelected}
              nameOf={nameOf}
              aparienciaDe={aparienciaDe}
            />
            <StudentList
              id="sobrados-titulo"
              title={t("profesor.mapa.sobrados")}
              description={t("profesor.mapa.sobradosTexto")}
              students={map.ahead}
              empty={t("profesor.mapa.sobradosVacio")}
              pose="dibujando"
              onOpen={setSelected}
              nameOf={nameOf}
              aparienciaDe={aparienciaDe}
            />
          </div>

          {map.exercises.length === 0 ? (
            <EmptyState title={t("profesor.mapa.sinEjerciciosTitulo")}>
              {t("profesor.mapa.sinEjerciciosTexto", { n: map.students.length })}
            </EmptyState>
          ) : (
            <Seccion
              id="mapa-titulo"
              titulo={t("profesor.secciones.mapa")}
              ayuda={t("profesor.mapa.ayuda")}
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
  const { idioma, t } = useIdioma();
  return (
    <p
      className="flex items-center gap-2 text-sm text-zinc-600"
      title={error ? undefined : t("profesor.mapa.actualiza", { s: REFRESH_MS / 1000 })}
    >
      {/* Still: it never blinks. */}
      <span aria-hidden className={`size-2 shrink-0 rounded-full ${error ? "bg-amber-500" : "bg-emerald-500"}`} />
      {error && expired
        ? t("profesor.mapa.caducadaDatos", { hora: formatTime(updatedAt, true, idioma) })
        : error
          ? t("profesor.mapa.sinConexionDatos", { hora: formatTime(updatedAt, true, idioma) })
          : // Hours and minutes: a clock ticking every 3 s distracts while the teacher talks (#160).
            t("profesor.mapa.alDia", { hora: formatTime(updatedAt, false, idioma) })}
      {error && !expired && <Kodee pose="patinando" size="sm" />}
    </p>
  );
}

function Legend() {
  const t = useT();
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-base text-zinc-800" aria-label={t("profesor.mapa.leyenda")}>
      {LEGEND_ORDER.map((state) => (
        <li key={state} className="flex items-center gap-1.5">
          <span
            aria-hidden
            className={`inline-block size-6 rounded-md ${STATE_STYLE[state].className}`}
          />
          {t(STATE_STYLE[state].label)}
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
  const t = useT();
  const cells = new Map<string, MapCell>(map.cells.map((c) => [`${c.studentId}/${c.exerciseId}`, c]));
  // #287: the column under the pointer or the focus. Its whole title goes in a line of its own above the
  // table, which always keeps its height: the table never moves or changes size for it.
  const [encima, setEncima] = useState<number | null>(null);
  const columna = encima === null ? null : map.exercises[encima];
  return (
    <div className="flex flex-col gap-1">
      <p aria-hidden className="h-7 truncate text-base text-zinc-700">
        {columna ? (
          <>
            <span className="font-semibold text-zinc-950">{t("profesor.mapa.ej", { n: encima! + 1 })}:</span>{" "}
            {t("profesor.mapa.verEjercicio", { titulo: columna.title })}
          </>
        ) : (
          "\u00a0"
        )}
      </p>
      {/* relative: the screen-reader texts of the cells (absolute, sr-only) stay inside this
          scroll box; without it they widened the whole page on a narrow screen (#134).
          No box of its own (#258): the table lives in the block's panel, like the student's list. */}
      <div className="relative -mx-1.5 overflow-x-auto">
        {/* #287: a fixed size. table-fixed with the name column set and the exercise columns sharing the
            rest: every exercise column is as wide as the others, whatever its title. The minimum width
            keeps them readable on a phone, where the box scrolls sideways. */}
        <table
          className="w-full table-fixed border-separate border-spacing-1.5 text-lg"
          style={{ minWidth: `calc(12rem + ${map.exercises.length} * 5.5rem)` }}
        >
          <colgroup>
            <col className="w-48" />
            {map.exercises.map((exercise) => (
              <col key={exercise.id} />
            ))}
          </colgroup>
          <caption className="sr-only">
            {t("profesor.mapa.caption")}
          </caption>
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 bg-white px-3 py-2 text-left font-semibold text-zinc-950">
                {t("profesor.mapa.alumno")}
              </th>
              {map.exercises.map((exercise, i) => (
                <th key={exercise.id} scope="col" className="h-16 px-0.5 py-1 text-center align-bottom font-semibold text-zinc-950">
                  {/* A button: what the class answered in this exercise (#154). One line, cut with «…»: the
                      whole title is still its text for screen readers, and shows in the line above (#287). */}
                  <button
                    type="button"
                    onClick={() => onOpenExercise({ id: exercise.id, title: exercise.title })}
                    onPointerEnter={() => setEncima(i)}
                    onPointerLeave={() => setEncima((n) => (n === i ? null : n))}
                    onFocus={() => setEncima(i)}
                    onBlur={() => setEncima((n) => (n === i ? null : n))}
                    className="block w-full rounded-md px-1 py-1 underline decoration-zinc-400 decoration-2 underline-offset-4 hover:bg-sky-50 hover:decoration-sky-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700"
                  >
                    <span className="block text-base text-zinc-600">{t("profesor.mapa.ej", { n: i + 1 })}</span>
                    <span className="block truncate text-base leading-tight">{exercise.title}</span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((student) => (
              <tr key={student.id}>
                <th scope="row" className="sticky left-0 h-12 bg-white px-1 text-left text-lg font-semibold text-zinc-950">
                  {/* The alumnito (#214), never when projecting (#217): see ConAlumnito. */}
                  <ConAlumnito apariencia={(student as MapStudentLook).appearance}>
                    <StudentButton student={student} onOpen={onOpen} nameOf={nameOf} />
                  </ConAlumnito>
                </th>
                {map.exercises.map((exercise) => {
                  const cell = cells.get(`${student.id}/${exercise.id}`);
                  const state = cell?.state ?? "not_started";
                  const attempts = cell?.attempts ?? 0;
                  const style = STATE_STYLE[state];
                  return (
                    // The colour is not read: the state's name is («Atascado, 3 intentos»).
                    // Student and exercise come from the row and column headers, so they are
                    // not repeated in every cell (#134).
                    <td
                      key={exercise.id}
                      className={`h-12 rounded-md text-center text-xl font-bold tabular-nums ${style.className}`}
                    >
                      {state === "not_started" ? (
                        <span className="sr-only">{t(style.label)}</span>
                      ) : (
                        <>
                          <span className="sr-only">{t(style.label)}, </span>
                          {attempts}
                          <span className="sr-only"> {t(attempts === 1 ? "profesor.mapa.intentoUno" : "profesor.mapa.intentos")}</span>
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
  /** Kodee next to the empty sentence (#258). */
  pose: KodeePose;
  onOpen: OpenFile;
  nameOf: NameOf;
  aparienciaDe: AparienciaDe;
}) {
  return (
    <Seccion id={props.id} titulo={<>{props.title} <Cuenta n={props.students.length} /></>} ayuda={props.description}>
      {props.students.length === 0 ? (
        <Vacio pose={props.pose}>{props.empty}</Vacio>
      ) : (
        <ul className="-ml-1 flex flex-wrap gap-x-2 gap-y-1 text-lg font-medium text-zinc-950">
          {props.students.map((s) => (
            <li key={s.id}>
              <ConAlumnito apariencia={props.aparienciaDe(s.id)}>
                <StudentButton student={s} onOpen={props.onOpen} nameOf={props.nameOf} />
              </ConAlumnito>
            </li>
          ))}
        </ul>
      )}
    </Seccion>
  );
}

/** A student's name that opens their file. */
function StudentButton({ student, onOpen, nameOf }: { student: MapStudent; onOpen: OpenFile; nameOf: NameOf }) {
  const t = useT();
  const name = nameOf(student);
  return (
    <button
      type="button"
      onClick={() => onOpen(student)}
      title={t("profesor.mapa.verFicha", { nombre: name })}
      className="block max-w-full truncate rounded-md px-2 py-1 text-left underline decoration-zinc-400 decoration-2 underline-offset-4 hover:bg-sky-50 hover:decoration-sky-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700"
    >
      {name}
    </button>
  );
}

/** `kodee`: Kodee holding the sign of an empty class (#197). */
function EmptyState({ title, kodee = false, children }: { title: string; kodee?: boolean; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border-2 border-dashed border-zinc-400 bg-white p-10 text-center">
      {kodee && <Kodee pose="sosteniendo" size="md" className="mb-3" />}
      <h2 className="mb-3 text-3xl font-bold text-zinc-950">{title}</h2>
      <p className="mx-auto max-w-2xl text-xl text-zinc-700">{children}</p>
    </div>
  );
}

function formatTime(date: Date, seconds: boolean, idioma: Idioma): string {
  return date.toLocaleTimeString(LOCALE[idioma], { hour: "2-digit", minute: "2-digit", second: seconds ? "2-digit" : undefined });
}
