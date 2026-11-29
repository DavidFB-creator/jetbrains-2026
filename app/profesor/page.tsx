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
import { LineaClase } from "@/components/profesor/LineaClase";
import { MapaClase } from "@/components/profesor/MapaClase";
import { ParaMananaServidor } from "@/components/profesor/ParaMananaServidor";
import { SesionCaducada } from "@/components/profesor/SesionCaducada";
import { IconoPizarra } from "@/components/pizarra/iconos";
import { IconoReloj } from "@/components/ui/iconos";
import { BARRA, BOTON_SECUNDARIO, FOCO, FONDO } from "@/components/ui/estilos";
import { SelectorIdioma } from "@/components/ui/selector-idioma";
import { fuenteCodigo, fuenteTexto } from "@/components/ui/fuentes";
import { getT } from "@/lib/i18n/servidor";
import type { Clave } from "@/lib/i18n/tipos";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: `${t("profesor.panel.meta")} - ${t("comun.app")}` };
}

/** The skip links, in the order of the page (#241): each section's heading and its title. */
const SALTOS: [string, Clave][] = [
  ["#manos-titulo", "profesor.secciones.manos"],
  ["#atascados-titulo", "profesor.secciones.atascados"],
  ["#apoyo-titulo", "profesor.secciones.apoyo"],
  ["#mapa-titulo", "profesor.secciones.mapa"],
  ["#animo-titulo", "profesor.secciones.animo"],
  ["#grupos-titulo", "profesor.secciones.grupos"],
  ["#grupos-trabajo-titulo", "profesor.secciones.gruposTrabajo"],
  ["#manana-titulo", "profesor.secciones.manana"],
];

// Same look as the student screens (canvas, title bar, panels, fonts), light like the whole app
// (#264): this screen is usually projected, and light with high contrast reads best there.
export default async function ProfesorPage() {
  const t = await getT();
  return (
    <main
      className={`flex flex-1 flex-col ${FONDO} ${fuenteCodigo.variable} ${fuenteTexto.className}`}
    >
      {/* With the keyboard, the map has one stop per student: these links jump past it (#134).
          Hidden until they get the focus with the first Tab. */}
      <nav
        aria-label={t("profesor.panel.saltar")}
        className="sr-only focus-within:not-sr-only focus-within:flex focus-within:flex-wrap focus-within:gap-3 focus-within:p-3"
      >
        {SALTOS.map(([href, seccion]) => (
          <a
            key={href}
            href={href}
            className="rounded-md bg-white px-3 py-1.5 text-lg font-semibold text-sky-900 underline ring-2 ring-sky-700"
          >
            {t("profesor.panel.irA", { seccion: t(seccion) })}
          </a>
        ))}
      </nav>

      <header className={BARRA}>
        <div className="mx-auto flex w-full max-w-[100rem] items-center gap-3 px-6 py-2.5 sm:px-10 md:py-3">
          <p className="text-sm font-semibold whitespace-nowrap text-zinc-700">{t("comun.app")}</p>
          <span aria-hidden className="h-4 w-px bg-zinc-300" />
          <p className="flex-1 truncate text-sm font-semibold">{t("profesor.comun.profesor")}</p>
          {/* In the title bar, so the row of actions under the title keeps its layout at 1024 px (#172). */}
          {/* The timer and the whiteboard: two separate tools, each with its own page. */}
          <Link
            href="/profesor/temporizador"
            className={`inline-flex items-center gap-2 rounded-md px-2 py-1 text-sm font-semibold text-zinc-800 hover:bg-zinc-100 hover:text-zinc-950 ${FOCO}`}
          >
            <IconoReloj className="size-4" />
            {t("profesor.secciones.temporizador")}
          </Link>
          <Link
            href="/profesor/pizarra"
            className={`inline-flex items-center gap-2 rounded-md px-2 py-1 text-sm font-semibold text-zinc-800 hover:bg-zinc-100 hover:text-zinc-950 ${FOCO}`}
          >
            <IconoPizarra className="size-4" />
            {t("profesor.comun.pizarra")}
          </Link>
          <EnlaceTutorias />
          <SelectorIdioma />
        </div>
        <div aria-hidden className="h-0.5 bg-linear-to-r from-sky-700 via-sky-400 to-cyan-300" />
      </header>

      <div className="mx-auto flex w-full max-w-[100rem] flex-1 flex-col gap-6 px-6 py-8 sm:px-10">
        <SesionCaducada />
        {/* One quiet row (#241): the title and the actions, no illustration or subtitle. */}
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-balance">{t("profesor.panel.titulo")}</h1>
              {/* The day and how many students there are, in one line (#258). */}
              <LineaClase />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ComoEntran />
              <Link href="/profesor/resumen" className={`${BOTON_SECUNDARIO} px-3 py-1.5 text-base`}>
                {t("profesor.panel.resumen")}
              </Link>
              <Link href="/profesor/clase" className={`${BOTON_SECUNDARIO} px-3 py-1.5 text-base`}>
                {t("profesor.panel.clase")}
              </Link>
              {/* Projecting in class: hide the names (also with ?proyector=1). */}
              <InterruptorProyector />
              <BotonSalir />
            </div>
          </div>
        </div>
        {/* Hands, alerts, the map and the mood. */}
        <MapaClase />
        {/* What is not for right now, folded. */}
        <div className="flex flex-col gap-4 lg:gap-5">
          {/* While the saved explanations load, the groups already show (without them). */}
          <Suspense fallback={<GruposClase />}>
            <GruposServidor />
          </Suspense>
          <GruposTrabajo />
          <Suspense fallback={<p className="text-xl text-zinc-700">{t("profesor.panel.cargandoManana")}</p>}>
            <ParaMananaServidor />
          </Suspense>
        </div>
      </div>
    </main>
  );
}
