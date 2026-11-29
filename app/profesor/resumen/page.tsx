import type { Metadata } from "next";
import Link from "next/link";
import { BotonImprimir } from "@/components/profesor/BotonImprimir";
import { BotonSalir } from "@/components/profesor/BotonSalir";
import { InterruptorProyector } from "@/components/profesor/InterruptorProyector";
import { ResumenClase } from "@/components/profesor/ResumenClase";
import { SesionCaducada } from "@/components/profesor/SesionCaducada";
import { BARRA, FOCO, FONDO } from "@/components/ui/estilos";
import { SelectorIdioma } from "@/components/ui/selector-idioma";
import { fuenteCodigo, fuenteTexto } from "@/components/ui/fuentes";
import { RadarIlustracion } from "@/components/ui/radar";
import { getT } from "@/lib/i18n/servidor";
import { NOMBRE_APP } from "@/lib/marca";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: `${t("profesor.paginas.resumen")} · ${t("comun.app")}` };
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
      <header className={`${BARRA} print:hidden`}>
        <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-6 py-2.5 sm:px-10 md:py-3">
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
          <SelectorIdioma className="ml-auto" />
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
              <h1 className="text-4xl font-bold tracking-tight">{t("profesor.paginas.resumen")}</h1>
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
