"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { FOCO, ISLA } from "@/components/ui/estilos";
import { useT } from "@/lib/i18n/cliente";

// One way to title every block of the teacher's panel: a short heading and the explanation behind
// a «?» (#241, #257). Each block is a panel («isla») like on the student's and the family's screens,
// with the family's title scale (#258), and still one accent: no coloured stripes or icon tiles.

type Props = {
  /** The heading's id: the skip links and the focus after an action use it. */
  id: string;
  titulo: ReactNode;
  /** What the block is, in a sentence: shown only when the teacher presses «?». */
  ayuda?: string;
  /** Buttons on the right of the heading. */
  acciones?: ReactNode;
  /** Folded under its heading (a <details>), for what is not urgent. */
  plegable?: boolean;
  /** Folded, but open when the page loads. */
  abierta?: boolean;
  className?: string;
  children: ReactNode;
};

/** The section title of the app: the family's sections use the same scale. */
export const TITULO_SECCION = "text-xl font-bold tracking-tight text-zinc-950";

export function Seccion({ id, titulo, ayuda, acciones, plegable = false, abierta = false, className = "", children }: Props) {
  const [ayudaAbierta, setAyudaAbierta] = useState(false);
  const ayudaId = useId();
  const plegado = useRef<HTMLDetailsElement>(null);
  const explicacion = ayuda && (
    <p id={ayudaId} hidden={!ayudaAbierta} className="text-base text-zinc-600">
      {ayuda}
    </p>
  );
  // #287: the «?» right after the last word of the heading, centred on its line, also when a long
  // heading wraps on a phone (it used to drop to a line of its own). The <h2> is inline so the «?»
  // can follow it, and stays outside it, so the heading's name is only the heading.
  const cabecera = (
    <div className="min-w-0 text-balance">
      <h2 id={id} tabIndex={-1} className={`inline ${TITULO_SECCION}`}>
        {titulo}
      </h2>
      {ayuda && (
        <>
          {/* A no-break space: the «?» never starts a line on its own. */}
          {"\u00a0"}
          <BotonAyuda
            id={ayudaId}
            abierta={ayudaAbierta}
            onToggle={() => {
              // Folded and closed: open it too, or the sentence would stay hidden inside.
              if (plegado.current && !ayudaAbierta) plegado.current.open = true;
              setAyudaAbierta((a) => !a);
            }}
          />
        </>
      )}
    </div>
  );

  if (plegable) {
    return (
      // Like the student's folded list of exercises: the panel, the chevron on the right, a line under the title.
      <details ref={plegado} open={abierta} className={`group ${ISLA} ${className}`}>
        {/* The heading goes inside <summary>: closed, it is still there for the skip links.
            The «?» too, next to it like in the other blocks (#287); it does not fold the block. */}
        <summary
          className={`flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 py-3 sm:px-5 [&::-webkit-details-marker]:hidden ${FOCO}`}
        >
          {cabecera}
          <span aria-hidden className="text-zinc-600 transition-transform group-open:rotate-180 motion-reduce:transition-none">
            ▾
          </span>
        </summary>
        <div className="flex flex-col gap-3 border-t border-zinc-200 px-4 py-4 sm:px-5">
          {explicacion}
          {children}
        </div>
      </details>
    );
  }
  return (
    <section aria-labelledby={id} className={`flex flex-col gap-3 ${ISLA} p-4 sm:p-5 ${className}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {cabecera}
        {acciones && <div className="ml-auto flex flex-wrap items-center gap-2">{acciones}</div>}
      </div>
      {explicacion}
      {children}
    </section>
  );
}

/** The «?» next to a heading: opens and closes one sentence that says what the block is. */
function BotonAyuda({ id, abierta, onToggle }: { id: string; abierta: boolean; onToggle: () => void }) {
  const t = useT();
  return (
    <button
      type="button"
      aria-expanded={abierta}
      aria-controls={id}
      aria-label={t("profesor.comun.queEsEsto")}
      title={t("profesor.comun.queEsEsto")}
      onClick={(e) => {
        // Inside a <summary>: without this, the click would also fold or unfold the block.
        e.preventDefault();
        onToggle();
      }}
      // Inline, in the heading's line, and centred on it. ml-2: a clear gap after «(3)» (#302).
      className={`relative -top-0.5 ml-2 inline-grid size-6 place-items-center rounded-full border border-zinc-300 align-middle text-xs font-bold text-zinc-600 hover:border-zinc-500 hover:text-zinc-900 aria-expanded:border-sky-700 aria-expanded:text-sky-800 ${FOCO}`}
    >
      ?
    </button>
  );
}

/** «(3)» after a heading. */
// ml-1 on top of the space: next to a bold, tight title, a bare space looked glued to it.
export const Cuenta = ({ n }: { n: number }) => <span className="ml-1 font-normal tracking-normal tabular-nums text-zinc-600">({n})</span>;
