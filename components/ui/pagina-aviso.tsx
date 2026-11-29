import { BarraFija } from "./barra-fija";
import Link from "next/link";
import type { ReactNode } from "react";
import { BARRA, CODIGO, FOCO, FONDO } from "./estilos";
import { fuenteCodigo, fuenteTexto } from "./fuentes";
import { Kodee, type KodeePose } from "./kodee";
import { SelectorIdioma } from "./selector-idioma";
import { NOMBRE_APP } from "@/lib/marca";

/**
 * A whole page that only says something went wrong (page not found, error),
 * with the same canvas and title bar as the rest of the app: an empty radar,
 * a short title, one sentence and the ways out (the `children`).
 */
export function PaginaAviso({
  codigo,
  titulo,
  texto,
  kodee,
  children,
}: {
  /** Small label above the title («404», «Error»). */
  codigo: string;
  titulo: string;
  texto: string;
  /** Kodee instead of the empty radar (#197). */
  kodee?: KodeePose;
  children: ReactNode;
}) {
  return (
    <main
      className={`flex flex-1 flex-col ${FONDO} ${fuenteCodigo.variable} ${fuenteTexto.className}`}
    >
      <BarraFija>
        <header className={BARRA}>
          <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-6 py-2.5 sm:px-10 md:py-3">
            <Link href="/" className={`flex items-center gap-3 rounded ${FOCO}`}>
              <span className="text-sm font-semibold">{NOMBRE_APP}</span>
            </Link>
            <span className="flex-1" />
            <SelectorIdioma />
          </div>
          <div aria-hidden className="h-0.5 bg-linear-to-r from-sky-700 via-sky-400 to-cyan-300" />
        </header>
      </BarraFija>
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-5 px-6 py-16 text-center">
        {kodee ? <Kodee pose={kodee} size="lg" /> : <Kodee pose="saltando-2" size="lg" />}
        <p className={`${CODIGO} text-sm font-semibold tracking-wide text-sky-800`}>{codigo}</p>
        <h1 className="text-4xl font-bold tracking-tight text-balance">{titulo}</h1>
        <p className="max-w-xl text-lg text-zinc-700">{texto}</p>
        <div className="mt-2 flex flex-wrap justify-center gap-3">{children}</div>
      </div>
    </main>
  );
}
