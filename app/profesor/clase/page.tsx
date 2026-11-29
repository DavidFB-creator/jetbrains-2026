import { BarraFija } from "@/components/ui/barra-fija";
import type { Metadata } from "next";
import { BotonAzar, HerramientasDocente } from "@/components/profesor/BarraHerramientas";
import Link from "next/link";
import { BotonSalir } from "@/components/profesor/BotonSalir";
import { PestanasClase } from "@/components/profesor/PestanasClase";
import { SesionCaducada } from "@/components/profesor/SesionCaducada";
import { VistaClase } from "@/components/profesor/VistaClase";
import { BARRA, FOCO, FONDO } from "@/components/ui/estilos";
import { SelectorIdioma } from "@/components/ui/selector-idioma";
import { fuenteCodigo, fuenteTexto } from "@/components/ui/fuentes";
import { getT } from "@/lib/i18n/servidor";
import { NOMBRE_APP } from "@/lib/marca";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: `${t("profesor.paginas.clase")} - ${t("comun.app")}` };
}

// The whole class at a glance (like ClassDojo's class view): every student's alumnito and name.
export default async function ClasePage() {
  const t = await getT();
  return (
    <main
      className={`flex flex-1 flex-col ${FONDO} ${fuenteCodigo.variable} ${fuenteTexto.className}`}
    >
      <BarraFija>
        <header className={BARRA}>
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
                  {t("profesor.comun.clase")}
                </li>
              </ol>
            </nav>
            {/* The class's tools, in the bar like the rest of the teacher's pages. */}
            <BotonAzar />
            <HerramientasDocente />
            <SelectorIdioma />
            <BotonSalir />
          </div>
          <div aria-hidden className="h-0.5 bg-linear-to-r from-sky-700 via-sky-400 to-cyan-300" />
        </header>
      </BarraFija>

      <div className="mx-auto flex w-full max-w-[100rem] flex-1 flex-col gap-6 px-6 py-8 sm:px-10">
        <SesionCaducada />
        <PestanasClase />
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h1 className="text-3xl font-bold tracking-tight">{t("profesor.paginas.clase")}</h1>
          <div className="flex flex-wrap items-center gap-3">
          </div>
        </div>
        <VistaClase />
      </div>
    </main>
  );
}
