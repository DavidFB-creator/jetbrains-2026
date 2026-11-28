import type { Metadata } from "next";
import Link from "next/link";
import { BotonImprimir } from "@/components/profesor/BotonImprimir";
import { BotonSalir } from "@/components/profesor/BotonSalir";
import { InterruptorProyector } from "@/components/profesor/InterruptorProyector";
import { ResumenClase } from "@/components/profesor/ResumenClase";
import { SesionCaducada } from "@/components/profesor/SesionCaducada";
import { BARRA, FOCO_SOBRE_BARRA, FONDO } from "@/components/ui/estilos";
import { fuenteCodigo, fuenteTexto } from "@/components/ui/fuentes";
import { LogoRadar } from "@/components/ui/iconos";
import { RadarIlustracion } from "@/components/ui/radar";

export const metadata: Metadata = { title: "Resumen de la clase · Radar de clase" };

// A document to print: always light (no theme switch), same canvas, title bar
// and panels as the rest of the app on screen. Printed: no bar, no buttons and
// black text on white (every descendant, chips and code included).
export default function ResumenPage() {
  return (
    <main
      data-theme="light"
      className={`flex flex-1 flex-col ${FONDO} ${fuenteCodigo.variable} ${fuenteTexto.className} print:bg-white print:[background-image:none] print:text-black print:**:bg-white! print:**:text-black!`}
    >
      <header className={`${BARRA} print:hidden`}>
        <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-6 py-2.5 sm:px-10 md:py-3">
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
                Resumen
              </li>
            </ol>
          </nav>
        </div>
        <div aria-hidden className="h-0.5 bg-linear-to-r from-sky-700 via-sky-400 to-cyan-300" />
      </header>

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-10 px-6 py-8 sm:px-10 print:max-w-none print:px-1 print:py-0">
        <SesionCaducada />
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="flex items-center gap-5">
            <RadarIlustracion
              className="hidden size-20 shrink-0 sm:block print:hidden"
              blips={[
                { angulo: 50, distancia: 0.55, color: "#10b981" },
                { angulo: 160, distancia: 0.75, color: "#10b981" },
                { angulo: 250, distancia: 0.5, color: "#dc2626" },
              ]}
            />
            <div>
              <h1 className="text-4xl font-bold tracking-tight">Resumen de la clase</h1>
              <p className="mt-2 text-xl text-zinc-700">
                Lo que ha pasado hoy: cifras, errores, lo previsto para mañana y cada alumno.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 print:hidden">
            <InterruptorProyector />
            <BotonImprimir />
            <BotonSalir />
          </div>
        </div>
        <ResumenClase />
      </div>
    </main>
  );
}
