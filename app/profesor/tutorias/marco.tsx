import { BarraFija } from "@/components/ui/barra-fija";
import Link from "next/link";
import { HerramientasDocente } from "@/components/profesor/BarraHerramientas";
import type { ReactNode } from "react";
import { BotonSalir } from "@/components/profesor/BotonSalir";
import { SesionCaducada } from "@/components/profesor/SesionCaducada";
import { BARRA, BOTON_SECUNDARIO, FOCO, FONDO } from "@/components/ui/estilos";
import { SelectorIdioma } from "@/components/ui/selector-idioma";
import { fuenteCodigo, fuenteTexto } from "@/components/ui/fuentes";
import { getT } from "@/lib/i18n/servidor";
import { NOMBRE_APP } from "@/lib/marca";

const MIGA = `rounded text-zinc-700 underline-offset-4 hover:text-zinc-950 hover:underline ${FOCO}`;

/**
 * The frame of the two office hours pages (#330): the messages and the timetable, each on its own.
 * Same title bar as the panel, the trail («Docent / Tutories / Horari»), the page's heading with
 * a link to the other page, and the content. `alto`: the content fills the screen (the chat).
 */
export async function MarcoTutorias({
  migas,
  titulo,
  enlace,
  alto = false,
  children,
}: {
  /** After «Docent»: the earlier ones with their link, the last one is this page. */
  migas: { texto: string; href?: string }[];
  titulo: string;
  /** To the other page: «Horari de tutories» or «Torna als missatges». */
  enlace: { texto: string; href: string };
  alto?: boolean;
  children: ReactNode;
}) {
  const t = await getT();
  return (
    <main
      className={`flex flex-col ${alto ? "h-dvh" : "min-h-dvh"} ${FONDO} ${fuenteCodigo.variable} ${fuenteTexto.className}`}
    >
      <BarraFija>
        <header className={BARRA}>
          <div className="mx-auto flex w-full max-w-[100rem] items-center gap-3 px-6 py-2.5 sm:px-10 md:py-3">
            <p className="hidden text-sm font-semibold whitespace-nowrap text-zinc-700 sm:block">{NOMBRE_APP}</p>
            <span aria-hidden className="hidden h-4 w-px bg-zinc-300 sm:block" />
            <nav aria-label={t("profesor.comun.estasEn")} className="min-w-0 flex-1">
              <ol className="flex items-center gap-2 text-sm font-semibold">
                <li>
                  <Link href="/profesor" className={MIGA}>
                    {t("profesor.comun.profesor")}
                  </Link>
                </li>
                {migas.map((m) => (
                  <li key={m.texto} className="flex min-w-0 items-center gap-2">
                    <span aria-hidden className="text-zinc-500">
                      /
                    </span>
                    {m.href ? (
                      <Link href={m.href} className={MIGA}>
                        {m.texto}
                      </Link>
                    ) : (
                      <span aria-current="page" className="truncate">
                        {m.texto}
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            </nav>
            <HerramientasDocente />
            <SelectorIdioma className="ml-auto" />
            <BotonSalir />
          </div>
          <div aria-hidden className="h-0.5 bg-linear-to-r from-sky-700 via-sky-400 to-cyan-300" />
        </header>
      </BarraFija>

      <div className={`mx-auto flex w-full max-w-[100rem] flex-1 flex-col gap-6 px-6 sm:px-10 ${alto ? "min-h-0 py-6" : "py-8"}`}>
        <SesionCaducada />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-bold tracking-tight">{titulo}</h1>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href={enlace.href}
              className={`${BOTON_SECUNDARIO} px-3 py-1.5 text-base`}
            >
              {enlace.texto}
            </Link>
          </div>
        </div>
        {children}
      </div>
    </main>
  );
}
