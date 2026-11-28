import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { loadWhiteboard } from "@/app/api/pizarra/datos";
import { PizarraProfesor } from "@/components/pizarra/pizarra-profesor";
import { BARRA, FOCO_SOBRE_BARRA, FONDO } from "@/components/ui/estilos";
import { fuenteCodigo, fuenteTexto } from "@/components/ui/fuentes";
import { LogoRadar } from "@/components/ui/iconos";
import { BotonTema } from "@/components/ui/tema";
import { ScriptTema } from "@/components/ui/tema-script";

export const metadata: Metadata = { title: "Pizarra · Radar de clase" };

// The teacher's whiteboard (#201). The teacher code is asked by proxy.ts, like the rest of
// /profesor. It fills the screen without scrolling: it is meant to be projected (1280×720
// at 125 %). Light by default, like the panel; the switch can still choose dark.
export default function PizarraPage() {
  return (
    <main
      data-tema-raiz
      data-theme="light"
      suppressHydrationWarning
      className={`flex h-dvh flex-col ${FONDO} ${fuenteCodigo.variable} ${fuenteTexto.className}`}
    >
      <ScriptTema />
      <header className={BARRA}>
        <div className="flex w-full items-center gap-3 px-4 py-2.5 sm:px-6">
          <LogoRadar className="size-7 shrink-0" />
          <p className="hidden text-sm font-semibold whitespace-nowrap text-zinc-300 sm:block">Radar de clase</p>
          <span aria-hidden className="hidden h-4 w-px bg-white/15 sm:block" />
          <nav aria-label="Estás en" className="min-w-0 flex-1">
            <ol className="flex items-center gap-2 text-sm font-semibold">
              <li>
                <Link
                  href="/profesor"
                  className={`rounded text-zinc-300 underline-offset-4 hover:text-white hover:underline ${FOCO_SOBRE_BARRA}`}
                >
                  Profesor
                </Link>
              </li>
              <li aria-hidden className="text-zinc-500">
                /
              </li>
              <li aria-current="page" className="truncate">
                <h1>Pizarra</h1>
              </li>
            </ol>
          </nav>
          <BotonTema />
        </div>
        <div aria-hidden className="h-0.5 bg-linear-to-r from-sky-700 via-sky-400 to-cyan-300" />
      </header>
      <Suspense fallback={<p className="p-6 text-lg text-zinc-700 dark:text-zinc-300">Cargando la pizarra…</p>}>
        <PizarraServidor />
      </Suspense>
    </main>
  );
}

/** Loads the saved whiteboard, so it survives a reload or going back to the panel. */
async function PizarraServidor() {
  await connection();
  return <PizarraProfesor initial={await loadWhiteboard()} />;
}
