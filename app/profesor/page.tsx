import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BotonSalir } from "@/components/profesor/BotonSalir";
import { ComoEntran } from "@/components/profesor/ComoEntran";
import { EnlaceTutorias } from "@/components/profesor/EnlaceTutorias";
import { GruposClase } from "@/components/profesor/GruposClase";
import { GruposServidor } from "@/components/profesor/GruposServidor";
import { GruposTrabajo } from "@/components/profesor/GruposTrabajo";
import { InterruptorProyector } from "@/components/profesor/InterruptorProyector";
import { ManosLevantadas } from "@/components/profesor/ManosLevantadas";
import { MapaClase } from "@/components/profesor/MapaClase";
import { ParaMananaServidor } from "@/components/profesor/ParaMananaServidor";
import { SesionCaducada } from "@/components/profesor/SesionCaducada";
import { Temporizador } from "@/components/profesor/Temporizador";
import { IconoPizarra } from "@/components/pizarra/iconos";
import { BARRA, FOCO, FOCO_SOBRE_BARRA, FONDO } from "@/components/ui/estilos";
import { fuenteCodigo, fuenteTexto } from "@/components/ui/fuentes";
import { LogoRadar } from "@/components/ui/iconos";
import { RadarIlustracion } from "@/components/ui/radar";
import { BotonTema } from "@/components/ui/tema";
import { ScriptTema } from "@/components/ui/tema-script";

export const metadata: Metadata = { title: "Profesor · Radar de clase" };

// Same look as the student screens (canvas, title bar, panels, fonts). Light by
// default whatever the system says: this screen is usually projected, and light
// with high contrast reads best on a projector. The switch can still choose dark.
export default function ProfesorPage() {
  return (
    // data-theme: light unless the teacher chose otherwise (ScriptTema, before React hydrates).
    <main
      data-tema-raiz
      data-theme="light"
      suppressHydrationWarning
      className={`flex flex-1 flex-col ${FONDO} ${fuenteCodigo.variable} ${fuenteTexto.className}`}
    >
      <ScriptTema />
      {/* With the keyboard, the map has one stop per student: these links jump past it (#134).
          Hidden until they get the focus with the first Tab. */}
      <nav
        aria-label="Saltar a una sección"
        className="sr-only focus-within:not-sr-only focus-within:flex focus-within:flex-wrap focus-within:gap-3 focus-within:p-3"
      >
        {[
          ["#atascados-titulo", "Atascados sin pedir ayuda"],
          ["#animo-titulo", "¿Cómo os ha ido?"],
          ["#temporizador-titulo", "Temporizador"],
          ["#manos-titulo", "Manos levantadas"],
          ["#grupos-titulo", "Errores repetidos"],
          ["#grupos-trabajo-titulo", "Grupos de trabajo"],
          ["#manana-titulo", "Para mañana"],
        ].map(([href, label]) => (
          <a
            key={href}
            href={href}
            className="rounded-md bg-white px-3 py-1.5 text-lg font-semibold text-sky-900 underline ring-2 ring-sky-700 dark:bg-[#1b1c20] dark:text-sky-200 dark:ring-sky-400"
          >
            Ir a «{label}»
          </a>
        ))}
      </nav>

      <header className={BARRA}>
        <div className="mx-auto flex w-full max-w-[100rem] items-center gap-3 px-6 py-2.5 sm:px-10 md:py-3">
          <LogoRadar className="size-7 shrink-0" />
          <p className="text-sm font-semibold whitespace-nowrap text-zinc-300">Radar de clase</p>
          <span aria-hidden className="h-4 w-px bg-white/15" />
          <p className="flex-1 truncate text-sm font-semibold">Profesor</p>
          {/* In the title bar, so the row of actions under the title keeps its layout at 1024 px (#172). */}
          <Link
            href="/profesor/pizarra"
            className={`inline-flex items-center gap-2 rounded-md px-2 py-1 text-sm font-semibold text-zinc-200 hover:bg-white/10 hover:text-white ${FOCO_SOBRE_BARRA}`}
          >
            <IconoPizarra className="size-4" />
            Pizarra
          </Link>
          <EnlaceTutorias />
          <BotonTema />
        </div>
        <div aria-hidden className="h-0.5 bg-linear-to-r from-sky-700 via-sky-400 to-cyan-300" />
      </header>

      <div className="mx-auto flex w-full max-w-[100rem] flex-1 flex-col gap-10 px-6 py-8 sm:px-10">
        <SesionCaducada />
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="flex items-center gap-5">
            {/* The class on the radar: this screen is what gives the app its name. */}
            <RadarIlustracion
              className="hidden size-20 shrink-0 sm:block"
              blips={[
                { angulo: 35, distancia: 0.6, color: "#10b981" },
                { angulo: 120, distancia: 0.8, color: "#f59e0b" },
                { angulo: 200, distancia: 0.45, color: "#dc2626" },
                { angulo: 290, distancia: 0.7, color: "#10b981" },
              ]}
            />
            <div>
              <h1 className="text-4xl font-bold tracking-tight">Mapa de la clase</h1>
              <p className="mt-2 text-xl text-zinc-700 dark:text-zinc-300">
                Quién va bien, quién está trabajando y quién se ha atascado.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <ComoEntran />
            <Link
              href="/profesor/resumen"
              className={`rounded-full bg-white px-4 py-2 text-lg font-semibold text-sky-900 ring-2 ring-sky-700 hover:bg-sky-50 dark:bg-[#1b1c20] dark:text-sky-200 dark:ring-sky-400 dark:hover:bg-sky-400/10 ${FOCO}`}
            >
              Resumen de la clase
            </Link>
            {/* Projecting in class: hide the names (also with ?proyector=1). */}
            <InterruptorProyector />
            <BotonSalir />
          </div>
        </div>
        <MapaClase />
        {/* Teacher's tools (#219): the timer (only this browser) and the raised hands. */}
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <Temporizador />
          <ManosLevantadas />
        </div>
        {/* While the saved explanations load, the groups already show (without them). */}
        <Suspense fallback={<GruposClase />}>
          <GruposServidor />
        </Suspense>
        <GruposTrabajo />
        <Suspense fallback={<p className="text-xl text-zinc-700 dark:text-zinc-300">Cargando «Para mañana»…</p>}>
          <ParaMananaServidor />
        </Suspense>
      </div>
    </main>
  );
}
