import type { Metadata } from "next";
import Link from "next/link";
import { BandejaTutorias } from "@/components/profesor/BandejaTutorias";
import { BotonSalir } from "@/components/profesor/BotonSalir";
import { HorarioTutorias } from "@/components/profesor/HorarioTutorias";
import { SesionCaducada } from "@/components/profesor/SesionCaducada";
import { BARRA, FOCO_SOBRE_BARRA, FONDO } from "@/components/ui/estilos";
import { fuenteCodigo, fuenteTexto } from "@/components/ui/fuentes";
import { LogoRadar } from "@/components/ui/iconos";
import { BotonTema } from "@/components/ui/tema";
import { ScriptTema } from "@/components/ui/tema-script";

export const metadata: Metadata = { title: "Tutorías · Radar de clase" };

// Office hours and the inbox (#199). A page of its own, so the projected panel (#172) stays as it is.
// Same canvas, title bar and theme switch as the panel.
export default function TutoriasPage() {
  return (
    <main
      data-tema-raiz
      data-theme="light"
      suppressHydrationWarning
      className={`flex flex-1 flex-col ${FONDO} ${fuenteCodigo.variable} ${fuenteTexto.className}`}
    >
      <ScriptTema />
      <header className={BARRA}>
        <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-6 py-2.5 sm:px-10 md:py-3">
          <LogoRadar className="size-7 shrink-0" />
          <p className="hidden text-sm font-semibold whitespace-nowrap text-zinc-300 sm:block">Radar de clase</p>
          <span aria-hidden className="hidden h-4 w-px bg-white/15 sm:block" />
          <nav aria-label="Estás en" className="min-w-0 flex-1">
            <ol className="flex items-center gap-2 text-sm font-semibold">
              <li>
                <Link href="/profesor" className={`rounded text-zinc-300 underline-offset-4 hover:text-white hover:underline ${FOCO_SOBRE_BARRA}`}>
                  Profesor
                </Link>
              </li>
              <li aria-hidden className="text-zinc-500">
                /
              </li>
              <li aria-current="page" className="truncate">
                Tutorías
              </li>
            </ol>
          </nav>
          <BotonTema />
        </div>
        <div aria-hidden className="h-0.5 bg-linear-to-r from-sky-700 via-sky-400 to-cyan-300" />
      </header>

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-6 py-8 sm:px-10">
        <SesionCaducada />
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <h1 className="text-4xl font-bold tracking-tight">Tutorías</h1>
            <p className="mt-2 text-xl text-zinc-700 dark:text-zinc-300">
              Cuándo te pueden escribir los alumnos y las familias, y lo que te han escrito.
            </p>
          </div>
          <BotonSalir />
        </div>
        <HorarioTutorias />
        <BandejaTutorias />
      </div>
    </main>
  );
}
