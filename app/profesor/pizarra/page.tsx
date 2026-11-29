import { BarraFija } from "@/components/ui/barra-fija";
import type { Metadata } from "next";
import { HerramientasDocente } from "@/components/profesor/BarraHerramientas";
import Link from "next/link";
import { BotonSalir } from "@/components/profesor/BotonSalir";
import { connection } from "next/server";
import { Suspense } from "react";
import { loadWhiteboard } from "@/app/api/pizarra/datos";
import { PizarraProfesor } from "@/components/pizarra/pizarra-profesor";
import { BARRA, FOCO, FONDO } from "@/components/ui/estilos";
import { SelectorIdioma } from "@/components/ui/selector-idioma";
import { fuenteCodigo, fuenteTexto } from "@/components/ui/fuentes";
import { getT } from "@/lib/i18n/servidor";
import { NOMBRE_APP } from "@/lib/marca";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: `${t("profesor.paginas.pizarra")} - ${t("comun.app")}` };
}

// The teacher's whiteboard (#201). The teacher code is asked by proxy.ts, like the rest of
// /profesor. It fills the screen without scrolling: it is meant to be projected (1280×720
// at 125 %). Light by default, like the panel; the switch can still choose dark.
export default async function PizarraPage() {
  const t = await getT();
  return (
    <main
      className={`flex h-dvh flex-col ${FONDO} ${fuenteCodigo.variable} ${fuenteTexto.className}`}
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
                  <h1>{t("profesor.paginas.pizarra")}</h1>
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
      <Suspense fallback={<p className="p-6 text-lg text-zinc-700">{t("profesor.paginas.cargandoPizarra")}</p>}>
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
