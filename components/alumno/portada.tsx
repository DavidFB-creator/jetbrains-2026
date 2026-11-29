"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { FOCO } from "@/components/ui/estilos";
import { IconoFlecha } from "@/components/ui/iconos";
import { Kodee, type KodeePose } from "@/components/ui/kodee";
import { useT } from "@/lib/i18n/cliente";
import { EntradaForm } from "./entrada-form";

/** Who already has a session in this browser (read on the server from the cookies). */
export type Sesiones = { alumno: string | null; profe: boolean; familia: string | null };

export const SIN_SESION: Sesiones = { alumno: null, profe: false, familia: null };

/**
 * «¿Quién eres?» (#220): three big choices, one under the other, each with Kodee (decorative); without icons since #285. The student's has the name form in the
 * same card, so a student still enters in one step; the teacher's and the family's are links
 * to their doors. With a session, the choice says «Seguir como …» and goes straight in.
 */
export function ElegirEntrada({ sesiones, otroNombre = false }: { sesiones: Sesiones; otroNombre?: boolean }) {
  const t = useT();
  return (
    <ul className="flex flex-col gap-3">
      <li>
        <Alumno nombre={sesiones.alumno} otroInicial={otroNombre} />
      </li>
      <li>
        <Opcion
          href={sesiones.profe ? "/profesor" : "/profesor/entrar"}
          titulo={sesiones.profe ? t("portada.profe.seguir") : t("portada.profe.titulo")}
          kodee="tarjeta-profe"
        />
      </li>
      <li>
        <Opcion
          href={sesiones.familia ? "/familia" : "/familia/entrar"}
          titulo={sesiones.familia ? t("portada.familia.seguir", { nombre: sesiones.familia }) : t("portada.familia.titulo")}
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

function Contenido({ titulo, kodee, flecha, tituloId }: {
  titulo: string;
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
      </span>
      <Kodee pose={kodee} size="sm" className="max-sm:[&_img]:size-12" />
    </>
  );
}

function Opcion(props: { href: string; titulo: string; kodee: KodeePose }) {
  const { href, ...contenido } = props;
  return (
    <Link href={href} className={OPCION}>
      <Contenido {...contenido} flecha />
    </Link>
  );
}

/**
 * The student's card. Without a session: its heading and the name form, in one card. With one:
 * «Seguir como Laura» (a link to /alumno) and «Entrar con otro nombre». That link swaps «Seguir
 * como Laura» for the same card as without a session, with «Mejor sigo como Laura» under it to go back.
 */
function Alumno({ nombre, otroInicial = false }: { nombre: string | null; otroInicial?: boolean }) {
  const t = useT();
  const [otro, setOtro] = useState(otroInicial);
  const formId = useId();
  const cabecera = { kodee: "tarjeta-alumno" as const };
  const enlace = `self-start rounded px-1 text-sm font-medium text-sky-800 underline underline-offset-4 hover:text-sky-950 ${FOCO}`;

  if (!nombre || otro) {
    return (
      <div className="flex flex-col gap-2">
        <section aria-labelledby={`${formId}-titulo`} className={TARJETA}>
          <div className="flex items-center gap-3 p-3 sm:gap-4 sm:p-4">
            <Contenido {...cabecera} titulo={t("portada.alumno.titulo")} tituloId={`${formId}-titulo`} />
          </div>
          <div className="border-t border-zinc-200 p-3 sm:p-4">
            <EntradaForm />
          </div>
        </section>
        {nombre && (
          <button type="button" onClick={() => setOtro(false)} className={enlace}>
            {t("portada.alumno.mejorSigo", { nombre })}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <Link href="/alumno" className={OPCION}>
        <Contenido {...cabecera} titulo={t("portada.alumno.seguir", { nombre })} flecha />
      </Link>
      <button type="button" onClick={() => setOtro(true)} className={enlace}>
        {t("portada.alumno.otroNombre")}
      </button>
    </div>
  );
}
