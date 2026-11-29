"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Alumnito } from "@/components/ui/alumnito";
import { FOCO } from "@/components/ui/estilos";
import type { Apariencia } from "@/lib/alumnitos/apariencia";
import type { ClassMap, MapStudent } from "@/lib/clase/mapa";
import { useT } from "@/lib/i18n/cliente";
import type { Clave } from "@/lib/i18n/tipos";
import type { CellState } from "@/lib/types";
import { FichaAlumno } from "./FichaAlumno";
import { Cuenta, TITULO_SECCION } from "./Seccion";
import { usePolling } from "./use-polling";

/** GET /api/clase/mapa also brings each student's alumnito (#214). */
type StudentLook = MapStudent & { appearance?: Apariencia };

/** A student who has not chosen an alumnito yet: the plain Kodee. */
const NEUTRO: Apariencia = { color: "morado", sombrero: null, cuello: null, zapatos: null, mano: null };

/**
 * The badge's colour, from the same states as «Alumne per exercici»: red if any exercise is stuck,
 * amber if one is under way, green if they've solved something, grey if they haven't started.
 * All with at least 4.5:1 contrast for the number.
 */
const BADGE: Record<CellState, { label: Clave; className: string }> = {
  stuck: { label: "profesor.mapa.estado.stuck", className: "bg-red-700 text-white" },
  in_progress: { label: "profesor.mapa.estado.in_progress", className: "bg-amber-300 text-zinc-950" },
  solved: { label: "profesor.mapa.estado.solved", className: "bg-emerald-700 text-white" },
  not_started: { label: "profesor.mapa.estado.not_started", className: "bg-zinc-200 text-zinc-900" },
};

function badgeOf(states: CellState[]): CellState {
  if (states.includes("stuck")) return "stuck";
  if (states.includes("in_progress")) return "in_progress";
  if (states.includes("solved")) return "solved";
  return "not_started";
}

const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * «La classe» (#348): the class at a glance, laid out like a classroom view. A card per student with
 * their alumnito standing on it, a badge with what they've solved, a «whole class» card first and a
 * toolbar at the bottom. Never in projector mode: real names and alumnitos always.
 */
export function VistaClase() {
  const t = useT();
  const status = usePolling<ClassMap>("/api/clase/mapa");
  const students = status.kind === "ready" ? (status.data.students as StudentLook[]) : [];
  const cells = status.kind === "ready" ? status.data.cells : [];
  const [selected, setSelected] = useState<MapStudent | null>(null);
  // The student «A l'atzar» picked (ringed until the next pick), and whether it's still jumping.
  const [picked, setPicked] = useState<string | null>(null);
  const [jumping, setJumping] = useState(false);
  const [news, setNews] = useState("");
  const cardRefs = useRef(new Map<string, HTMLButtonElement>());

  useEffect(() => {
    if (!picked || !jumping) return;
    cardRefs.current.get(picked)?.scrollIntoView({ block: "center", behavior: reducedMotion() ? "auto" : "smooth" });
    // A short jump: about two bounces, then still. With «reduce motion», no jump at all (motion-safe).
    const timer = setTimeout(() => setJumping(false), 1200);
    return () => clearTimeout(timer);
  }, [picked, jumping]);

  if (status.kind === "loading") {
    return (
      <p className="text-2xl text-zinc-700" role="status">
        {status.failed ? t("profesor.mapa.sinServidor") : t("profesor.clase.cargando")}
      </p>
    );
  }
  if (students.length === 0) return <p className="text-2xl text-zinc-700">{t("profesor.clase.vacio")}</p>;

  const statesOf = (id: string) => cells.filter((c) => c.studentId === id).map((c) => c.state);
  const solvedOf = (id: string) => statesOf(id).filter((s) => s === "solved").length;
  const total = cells.filter((c) => c.state === "solved").length;

  function pickRandom() {
    const s = students[Math.floor(Math.random() * students.length)];
    setPicked(s.id);
    setJumping(true);
    setNews(t("profesor.manos.haSalido", { nombre: s.name }));
  }

  return (
    <section aria-labelledby="clase-alumnos" className="flex flex-col gap-3 pb-28">
      {/* The number of students like the panel's sections: «Alumnes (24)». */}
      <h2 id="clase-alumnos" className={TITULO_SECCION}>
        {t("profesor.resumen.alumnos")} <Cuenta n={students.length} />
      </h2>
      {/* pt-16: room for the alumnitos standing above the first row of cards. */}
      <ul className="grid grid-cols-2 gap-x-4 gap-y-20 pt-16 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-8">
        <li>
          <TarjetaClase students={students} total={total} />
        </li>
        {students.map((s) => {
          const badge = BADGE[badgeOf(statesOf(s.id))];
          const solved = solvedOf(s.id);
          const isPicked = picked === s.id;
          return (
            <li key={s.id}>
              <button
                ref={(el) => {
                  if (el) cardRefs.current.set(s.id, el);
                  else cardRefs.current.delete(s.id);
                }}
                type="button"
                onClick={() => setSelected(s)}
                aria-label={t("profesor.clase.abrir", { nombre: s.name, n: solved, estado: t(badge.label).toLocaleLowerCase() })}
                className={`relative flex w-full flex-col items-center rounded-2xl bg-white px-3 pb-4 shadow-md transition hover:-translate-y-0.5 hover:shadow-lg motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${FOCO} ${
                  isPicked ? `ring-4 ring-sky-600 ${jumping ? "motion-safe:animate-bounce" : ""}` : "ring-1 ring-zinc-200"
                }`}
              >
                {/* The alumnito stands on the card: half of it above the top edge. */}
                <Alumnito apariencia={s.appearance ?? NEUTRO} size="lg" className="-mt-16 h-auto w-28" />
                <span className="mt-1 w-full truncate text-center text-xl font-semibold text-zinc-950">{s.name}</span>
                <span
                  aria-hidden
                  className={`absolute -top-3 -right-3 grid size-10 place-items-center rounded-full text-lg font-bold tabular-nums shadow ring-2 ring-white ${badge.className}`}
                >
                  {solved}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p role="status" aria-live="polite" className="sr-only">
        {news}
      </p>
      <BarraClase onRandom={pickRandom} />
      {selected && <FichaAlumno key={selected.id} student={selected} onClose={() => setSelected(null)} />}
    </section>
  );
}

/** The first card, «Tota la classe»: a few alumnitos together and the class's solved exercises. */
function TarjetaClase({ students, total }: { students: StudentLook[]; total: number }) {
  const t = useT();
  const few = students.slice(0, 3);
  return (
    <div className="relative flex w-full flex-col items-center rounded-2xl bg-sky-50 px-3 pb-4 shadow-md ring-1 ring-sky-200">
      <div aria-hidden className="-mt-16 flex h-28 items-end justify-center">
        {few.map((s, i) => (
          <Alumnito
            key={s.id}
            apariencia={s.appearance ?? NEUTRO}
            size="lg"
            className={`h-auto ${i === 1 ? "z-10 w-20" : "w-14"} ${i > 0 ? "-ml-5" : ""}`}
          />
        ))}
      </div>
      <span className="mt-1 text-center text-xl font-semibold text-zinc-950">{t("profesor.clase.todaLaClase")}</span>
      <span className="text-center text-base text-zinc-700">{t("profesor.clase.resueltos", { n: total })}</span>
      <span
        aria-hidden
        className="absolute -top-3 -right-3 grid h-10 min-w-10 place-items-center rounded-full bg-sky-700 px-2 text-lg font-bold text-white tabular-nums shadow ring-2 ring-white"
      >
        {total}
      </span>
    </div>
  );
}

const BOTON_BARRA = `inline-flex items-center justify-center rounded-xl px-4 py-2.5 text-lg font-semibold text-zinc-800 hover:bg-zinc-100 ${FOCO}`;

/** The toolbar fixed at the bottom: random student, timer, whiteboard and full screen. */
function BarraClase({ onRandom }: { onRandom: () => void }) {
  const t = useT();
  const [full, setFull] = useState(false);

  useEffect(() => {
    const sync = () => setFull(document.fullscreenElement !== null);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  function toggleFull() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.().catch(() => undefined);
  }

  return (
    <nav
      aria-label={t("profesor.clase.herramientas")}
      className="fixed inset-x-0 bottom-4 z-30 mx-auto flex w-fit max-w-[calc(100%-2rem)] flex-wrap items-center justify-center gap-1 rounded-2xl bg-white/95 p-1.5 shadow-lg ring-1 ring-zinc-200 backdrop-blur"
    >
      <button type="button" onClick={onRandom} className={BOTON_BARRA}>
        {t("profesor.clase.azar")}
      </button>
      <Link href="/profesor/temporizador" className={BOTON_BARRA}>
        {t("profesor.clase.temporizador")}
      </Link>
      <Link href="/profesor/pizarra" className={BOTON_BARRA}>
        {t("profesor.clase.pizarra")}
      </Link>
      <button type="button" onClick={toggleFull} aria-pressed={full} className={BOTON_BARRA}>
        {full ? t("profesor.clase.salirPantallaCompleta") : t("profesor.clase.pantallaCompleta")}
      </button>
    </nav>
  );
}
