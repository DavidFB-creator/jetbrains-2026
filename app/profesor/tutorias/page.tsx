import type { Metadata } from "next";
import Link from "next/link";
import { BandejaTutorias } from "@/components/profesor/BandejaTutorias";
import { BotonSalir } from "@/components/profesor/BotonSalir";
import { HorarioTutorias } from "@/components/profesor/HorarioTutorias";
import { SesionCaducada } from "@/components/profesor/SesionCaducada";
import { BARRA, FOCO, FONDO } from "@/components/ui/estilos";
import { SelectorIdioma } from "@/components/ui/selector-idioma";
import { fuenteCodigo, fuenteTexto } from "@/components/ui/fuentes";
import { getT } from "@/lib/i18n/servidor";
import { NOMBRE_APP } from "@/lib/marca";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: `${t("profesor.paginas.tutorias")} · ${t("comun.app")}` };
}

// Office hours and the inbox (#199). A page of its own, so the projected panel (#172) stays as it is.
// Same canvas, title bar and theme switch as the panel.
export default async function TutoriasPage() {
  const t = await getT();
  return (
    <main
      className={`flex flex-1 flex-col ${FONDO} ${fuenteCodigo.variable} ${fuenteTexto.className}`}
    >
      <header className={BARRA}>
        <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-6 py-2.5 sm:px-10 md:py-3">
          <p className="hidden text-sm font-semibold whitespace-nowrap text-zinc-700 sm:block">{NOMBRE_APP}</p>
          <span aria-hidden className="hidden h-4 w-px bg-zinc-300 sm:block" />
          <nav aria-label={t("profesor.comun.estasEn")} className="min-w-0 flex-1">
            <ol className="flex items-center gap-2 text-sm font-semibold">
              <li>
                <Link href="/profesor" className={`rounded text-zinc-700 underline-offset-4 hover:text-zinc-950 hover:underline ${FOCO}`}>
                  {t("profesor.comun.profesor")}
                </Link>
              </li>
              <li aria-hidden className="text-zinc-500">
                /
              </li>
              <li aria-current="page" className="truncate">
                {t("profesor.paginas.tutorias")}
              </li>
            </ol>
          </nav>
          <SelectorIdioma className="ml-auto" />
        </div>
        <div aria-hidden className="h-0.5 bg-linear-to-r from-sky-700 via-sky-400 to-cyan-300" />
      </header>

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-6 py-8 sm:px-10">
        <SesionCaducada />
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <h1 className="text-4xl font-bold tracking-tight">{t("profesor.paginas.tutorias")}</h1>
          </div>
          <BotonSalir />
        </div>
        <HorarioTutorias />
        <BandejaTutorias />
      </div>
    </main>
  );
}
