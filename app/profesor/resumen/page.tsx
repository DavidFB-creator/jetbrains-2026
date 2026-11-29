import { BarraFija } from "@/components/ui/barra-fija";
import type { Metadata } from "next";
import { HerramientasDocente } from "@/components/profesor/BarraHerramientas";
import Link from "next/link";
import { BotonSalir } from "@/components/profesor/BotonSalir";
import { InterruptorProyector } from "@/components/profesor/InterruptorProyector";
import { ResumenClase } from "@/components/profesor/ResumenClase";
import { PestanasClase } from "@/components/profesor/PestanasClase";
import { SesionCaducada } from "@/components/profesor/SesionCaducada";
import { BARRA, FOCO, FONDO } from "@/components/ui/estilos";
import { SelectorIdioma } from "@/components/ui/selector-idioma";
import { fuenteCodigo, fuenteTexto } from "@/components/ui/fuentes";
import { getT } from "@/lib/i18n/servidor";
import { NOMBRE_APP } from "@/lib/marca";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: `${t("profesor.paginas.resumen")} - ${t("comun.app")}` };
}

// A document to print: always light (no theme switch), same canvas, title bar
// and panels as the rest of the app on screen. Printed: no bar, no buttons and
// black text on white (every descendant, chips and code included).
export default async function ResumenPage() {
  const t = await getT();
  return (
    <main
      className={`flex flex-1 flex-col ${FONDO} ${fuenteCodigo.variable} ${fuenteTexto.className} print:bg-white print:[background-image:none] print:text-black print:**:bg-white! print:**:text-black!`}
    >
      <BarraFija>
        <header className={`${BARRA} print:hidden`}>
          <div className="mx-auto flex w-full max-w-[100rem] items-center gap-3 px-6 py-2.5 sm:px-10 md:py-3">
            <p className="hidden text-sm font-semibold whitespace-nowrap text-zinc-700 sm:block">{NOMBRE_APP}</p>
            <span aria-hidden className="hidden h-4 w-px bg-zinc-300 sm:block" />
            <nav aria-label={t("profesor.comun.estasEn")} className="min-w-0 flex-1">
              <ol className="flex items-center gap-2 text-sm font-semibold">
                <li>
                  <Link
                    href="/profesor"
                    className={`rounded text-zinc-700 underline-offset-4 hover:text-zinc-950 hover:underline ${FOCO}`}
                  >
                    {t("profesor.comun.profesor")}
                  </Link>
                </li>
                <li aria-hidden className="text-zinc-500">
                  /
                </li>
                <li aria-current="page" className="truncate">
                  {t("profesor.comun.resumen")}
                </li>
              </ol>
            </nav>
            <HerramientasDocente />
            <SelectorIdioma className="ml-auto" />
            <BotonSalir />
          </div>
          <div aria-hidden className="h-0.5 bg-linear-to-r from-sky-700 via-sky-400 to-cyan-300" />
        </header>
      </BarraFija>

      <div className="mx-auto flex w-full max-w-[100rem] flex-1 flex-col gap-6 px-6 py-8 sm:px-10 print:max-w-none print:px-1 print:py-0">
        <SesionCaducada />
        <PestanasClase />
        <div className="flex flex-wrap items-end justify-between gap-6">
          {/* #302: only the title, no logo next to it. */}
          <h1 className="text-3xl font-bold tracking-tight">{t("profesor.paginas.resumen")}</h1>
          <div className="flex flex-wrap items-center gap-3 print:hidden">
            <InterruptorProyector />
          </div>
        </div>
        <ResumenClase />
      </div>
    </main>
  );
}
