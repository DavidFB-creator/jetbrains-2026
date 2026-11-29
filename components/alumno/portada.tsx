"use client";

import Link from "next/link";
import { useId, useState, type ReactNode } from "react";
import { FOCO } from "@/components/ui/estilos";
import { IconoFlecha } from "@/components/ui/iconos";
import { Kodee, type KodeePose } from "@/components/ui/kodee";
import { useT } from "@/lib/i18n/cliente";
import { EntradaForm } from "./entrada-form";

/** Who already has a session in this browser (read on the server from the cookies). */
export type Sesiones = { alumno: string | null; profe: boolean; familia: string | null };

export const SIN_SESION: Sesiones = { alumno: null, profe: false, familia: null };

/**
 * «¿Quién eres?» (#220): three big choices, one under the other, each with its icon, a line
 * that says what is behind it and Kodee (decorative). The student's has the name form in the
 * same card, so a student still enters in one step; the teacher's and the family's are links
 * to their doors. With a session, the choice says «Seguir como …» and goes straight in.
 */
export function ElegirEntrada({ sesiones }: { sesiones: Sesiones }) {
  const t = useT();
  return (
    <ul className="flex flex-col gap-3">
      <li>
        <Alumno nombre={sesiones.alumno} />
      </li>
      <li>
        <Opcion
          href={sesiones.profe ? "/profesor" : "/profesor/entrar"}
          icono={<IconoProfe className="size-5 sm:size-6" />}
          tesela="bg-violet-100 text-violet-800"
          titulo={sesiones.profe ? t("portada.profe.seguir") : t("portada.profe.titulo")}
          texto={t("portada.profe.texto")}
          kodee="tarjeta-profe"
        />
      </li>
      <li>
        <Opcion
          href={sesiones.familia ? "/familia" : "/familia/entrar"}
          icono={<IconoFamilia className="size-5 sm:size-6" />}
          tesela="bg-emerald-100 text-emerald-800"
          titulo={sesiones.familia ? t("portada.familia.seguir", { nombre: sesiones.familia }) : t("portada.familia.titulo")}
          texto={t("portada.familia.texto")}
          kodee="tarjeta-familia"
        />
      </li>
    </ul>
  );
}

const TARJETA =
  "rounded-xl border border-zinc-300 bg-white";
// A whole card that is a link: at least 44 px to touch (it is about 96), a clear hover and the
// app's visible focus.
const OPCION = `${TARJETA} group flex w-full items-center gap-3 p-3 text-left sm:gap-4 sm:p-4 transition-colors hover:border-sky-700 hover:bg-sky-50 ${FOCO}`;
const TESELA_ALUMNO = "bg-sky-100 text-sky-800";

function Contenido({ icono, tesela, titulo, texto, kodee, flecha, tituloId }: {
  icono: ReactNode;
  tesela: string;
  titulo: string;
  texto: string;
  kodee: KodeePose;
  flecha?: boolean;
  /** The title is the card's heading (the student's card, which is not a link). */
  tituloId?: string;
}) {
  const Titulo = tituloId ? "h3" : "span";
  const corte = titulo.lastIndexOf(" ") + 1;
  const [inicio, ultima] = [titulo.slice(0, corte), titulo.slice(corte)];
  return (
    <>
      <span aria-hidden className={`grid size-9 shrink-0 place-items-center rounded-lg sm:size-11 ${tesela}`}>
        {icono}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        {/* The arrow goes with the last word, so a long title never leaves it alone on a line. */}
        <Titulo id={tituloId} className="text-lg leading-snug font-bold text-zinc-950">
          {inicio}
          <span className="whitespace-nowrap">
            {ultima}
            {flecha && (
              <IconoFlecha className="ml-1.5 inline size-4 align-[-2px] text-zinc-500 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
            )}
          </span>
        </Titulo>
        <span className="text-sm text-zinc-700">{texto}</span>
      </span>
      <Kodee pose={kodee} size="sm" className="max-sm:[&_img]:size-12" />
    </>
  );
}

function Opcion(props: { href: string; icono: ReactNode; tesela: string; titulo: string; texto: string; kodee: KodeePose }) {
  const { href, ...contenido } = props;
  return (
    <Link href={href} className={OPCION}>
      <Contenido {...contenido} flecha />
    </Link>
  );
}

/**
 * The student's card. Without a session: its heading and the name form, in one card. With one:
 * «Seguir como Laura» (a link to /alumno) and «Entrar con otro nombre», which opens the form.
 */
function Alumno({ nombre }: { nombre: string | null }) {
  const t = useT();
  const [otro, setOtro] = useState(false);
  const formId = useId();
  const cabecera = { icono: <IconoAlumno className="size-5 sm:size-6" />, tesela: TESELA_ALUMNO, kodee: "tarjeta-alumno" as const };

  if (!nombre) {
    return (
      <section aria-labelledby={`${formId}-titulo`} className={TARJETA}>
        <div className="flex items-center gap-3 p-3 sm:gap-4 sm:p-4">
          <Contenido {...cabecera} titulo={t("portada.alumno.titulo")} texto={t("portada.alumno.texto")} tituloId={`${formId}-titulo`} />
        </div>
        <div className="border-t border-zinc-200 p-3 sm:p-4">
          <EntradaForm />
        </div>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <Link href="/alumno" className={OPCION}>
        <Contenido {...cabecera} titulo={t("portada.alumno.seguir", { nombre })} texto={t("portada.alumno.volver")} flecha />
      </Link>
      <button
        type="button"
        aria-expanded={otro}
        aria-controls={formId}
        onClick={() => setOtro((o) => !o)}
        className={`self-start rounded px-1 text-sm font-medium text-sky-800 underline underline-offset-4 hover:text-sky-950 ${FOCO}`}
      >
        {otro ? t("portada.alumno.mejorSigo", { nombre }) : t("portada.alumno.otroNombre")}
      </button>
      {/* Mounted when it opens, so the field gets the focus (autoFocus) at that moment. */}
      <div id={formId}>{otro && <div className={`${TARJETA} p-3 sm:p-4`}><EntradaForm /></div>}</div>
    </div>
  );
}

// ── Icons (decorative, drawn like components/ui/iconos.tsx) ─────────────────────────────

function Icono({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className}>
      {children}
    </svg>
  );
}

/** A student: a laptop with code on it. */
const IconoAlumno = ({ className }: { className?: string }) => (
  <Icono className={className}>
    <rect x="4" y="4" width="16" height="11" rx="1.5" />
    <path d="M2 19h20M10 8l-2 1.5 2 1.5M14 8l2 1.5-2 1.5" />
  </Icono>
);

/** The teacher: a board with a pointer. */
const IconoProfe = ({ className }: { className?: string }) => (
  <Icono className={className}>
    <rect x="3" y="3" width="18" height="12" rx="1.5" />
    <path d="M7 11l3-3 2 2 4-4M12 15v3M8 21l4-3 4 3" />
  </Icono>
);

/** A family: a house with a heart. */
const IconoFamilia = ({ className }: { className?: string }) => (
  <Icono className={className}>
    <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-9z" />
    <path d="M12 17.5s-3-1.8-3-3.6a1.6 1.6 0 0 1 3-.8 1.6 1.6 0 0 1 3 .8c0 1.8-3 3.6-3 3.6z" />
  </Icono>
);
