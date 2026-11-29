"use client";

import { useId, useState, type ReactNode } from "react";
import { FOCO } from "@/components/ui/estilos";

// One way to title every block of the teacher's panel (#241): a short heading, the explanation
// behind a «?», and no card, tile or coloured stripe around it. Hierarchy with type and space.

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

const TITULO = "text-xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50";

export function Seccion({ id, titulo, ayuda, acciones, plegable = false, abierta = false, className = "", children }: Props) {
  if (plegable) {
    return (
      <details open={abierta} className={`group border-t border-zinc-300/80 pt-4 dark:border-white/10 ${className}`}>
        {/* The heading goes inside <summary>: closed, it is still there for the skip links. */}
        <summary className={`flex cursor-pointer list-none items-center gap-2 rounded-md [&::-webkit-details-marker]:hidden ${FOCO}`}>
          <span aria-hidden className="text-zinc-500 transition-transform group-open:rotate-90 motion-reduce:transition-none dark:text-zinc-400">
            ▸
          </span>
          <h2 id={id} tabIndex={-1} className={TITULO}>
            {titulo}
          </h2>
        </summary>
        <div className="mt-4 flex flex-col gap-3">
          {/* #257: behind its «?», as in the other blocks: open, the block itself is what matters. */}
          {ayuda && (
            <div className="-mt-1 flex flex-wrap items-center gap-2 pl-[1.3rem]">
              <Ayuda texto={ayuda} />
            </div>
          )}
          {children}
        </div>
      </details>
    );
  }
  return (
    <section aria-labelledby={id} className={`flex flex-col gap-3 ${className}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 id={id} tabIndex={-1} className={TITULO}>
          {titulo}
        </h2>
        {ayuda && <Ayuda texto={ayuda} />}
        {acciones && <div className="ml-auto flex flex-wrap items-center gap-2">{acciones}</div>}
      </div>
      {children}
    </section>
  );
}

/** The «?» next to a heading: opens and closes one sentence that says what the block is. */
function Ayuda({ texto }: { texto: string }) {
  const [abierta, setAbierta] = useState(false);
  const id = useId();
  return (
    <>
      <button
        type="button"
        aria-expanded={abierta}
        aria-controls={id}
        aria-label="Qué es esto"
        title="Qué es esto"
        onClick={() => setAbierta((a) => !a)}
        className={`grid size-6 place-items-center rounded-full border border-zinc-300 text-xs font-bold text-zinc-600 hover:border-zinc-500 hover:text-zinc-900 aria-expanded:border-sky-700 aria-expanded:text-sky-800 dark:border-white/20 dark:text-zinc-400 dark:hover:text-zinc-100 dark:aria-expanded:border-sky-400 dark:aria-expanded:text-sky-300 ${FOCO}`}
      >
        ?
      </button>
      <p id={id} hidden={!abierta} className="basis-full text-base text-zinc-600 dark:text-zinc-400">
        {texto}
      </p>
    </>
  );
}

/** «(3)» after a heading. */
export const Cuenta = ({ n }: { n: number }) => <span className="font-normal tabular-nums text-zinc-600 dark:text-zinc-400">({n})</span>;
