import { BarraFija } from "@/components/ui/barra-fija";
import type { Metadata } from "next";
import { HerramientasDocente } from "@/components/profesor/BarraHerramientas";
import Link from "next/link";
import { BotonSalir } from "@/components/profesor/BotonSalir";
import { SesionCaducada } from "@/components/profesor/SesionCaducada";
import { Temporizador } from "@/components/profesor/Temporizador";
import { BARRA, FOCO, FONDO } from "@/components/ui/estilos";
import { SelectorIdioma } from "@/components/ui/selector-idioma";
import { fuenteCodigo, fuenteTexto } from "@/components/ui/fuentes";
import { getT } from "@/lib/i18n/servidor";
import { NOMBRE_APP } from "@/lib/marca";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: `${t("profesor.secciones.temporizador")} - ${t("comun.app")}` };
}

// The timer on its own page, next to the whiteboard in the panel's bar: two separate tools.
// Its state lives in this browser (localStorage), so it keeps counting while the teacher is elsewhere.
export default async function TemporizadorPage() {
  const t = await getT();
  return (
    <main className={`flex flex-1 flex-col ${FONDO} ${fuenteCodigo.variable} ${fuenteTexto.className}`}>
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
                  {t("profesor.secciones.temporizador")}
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

      <div className="mx-auto flex w-full max-w-[100rem] flex-1 flex-col gap-6 px-6 py-8 sm:px-10">
        <SesionCaducada />
        <Temporizador plegable={false} />
      </div>
    </main>
  );
}
