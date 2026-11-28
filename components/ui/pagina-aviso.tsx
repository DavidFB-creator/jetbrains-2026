import Link from "next/link";
import type { ReactNode } from "react";
import { BARRA, CODIGO, FOCO_SOBRE_BARRA, FONDO } from "./estilos";
import { fuenteCodigo, fuenteTexto } from "./fuentes";
import { LogoRadar } from "./iconos";
import { Kodee, type KodeePose } from "./kodee";
import { RadarIlustracion } from "./radar";
import { BotonTema } from "./tema";
import { ScriptTema } from "./tema-script";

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
    // data-theme: set by ScriptTema from the theme chosen before (system otherwise).
    <main
      data-tema-raiz
      suppressHydrationWarning
      className={`flex flex-1 flex-col ${FONDO} ${fuenteCodigo.variable} ${fuenteTexto.className}`}
    >
      <ScriptTema />
      <header className={BARRA}>
        <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-6 py-2.5 sm:px-10 md:py-3">
          <Link href="/" className={`flex items-center gap-3 rounded ${FOCO_SOBRE_BARRA}`}>
            <LogoRadar className="size-7 shrink-0" />
            <span className="text-sm font-semibold">Radar de clase</span>
          </Link>
          <span className="flex-1" />
          <BotonTema />
        </div>
        <div aria-hidden className="h-0.5 bg-linear-to-r from-sky-700 via-sky-400 to-cyan-300" />
      </header>
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-5 px-6 py-16 text-center">
        {kodee ? <Kodee pose={kodee} size="lg" /> : <RadarIlustracion blips={[]} className="size-36 sm:size-44" />}
        <p className={`${CODIGO} text-sm font-semibold tracking-wide text-sky-800 dark:text-sky-300`}>{codigo}</p>
        <h1 className="text-4xl font-bold tracking-tight text-balance">{titulo}</h1>
        <p className="max-w-xl text-lg text-zinc-700 dark:text-zinc-300">{texto}</p>
        <div className="mt-2 flex flex-wrap justify-center gap-3">{children}</div>
      </div>
    </main>
  );
}
