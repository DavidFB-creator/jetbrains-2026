"use client";

import { BARRA, CABECERA_ISLA, ISLA } from "@/components/ui/estilos";
import { useT } from "@/lib/i18n/cliente";

/** A grey block that stands for content still loading. It pulses softly (not with reduced motion). */
function Bloque({ className }: { className: string }) {
  return <span className={`block rounded-md bg-zinc-200 motion-safe:animate-pulse ${className}`} />;
}

/**
 * While /alumno loads: the shape of the screen (title bar, list, exercise and
 * Tutor), so nothing jumps when the content arrives. Screen readers hear one line.
 */
export function EsqueletoAlumno() {
  // A client component (#272): the Suspense fallback reads the language from the provider of the layout.
  const t = useT();
  return (
    <>
      <p role="status" className="sr-only">
        {t("alumno.cargando")}
      </p>
      <div aria-hidden className="flex flex-1 flex-col">
        <div className={BARRA}>
          <div className="mx-auto flex w-full max-w-7xl items-center gap-3 px-4 py-2.5 sm:px-6 md:py-3">
            {/* Where the alumnito goes (#236: no logo in the bar). */}
            <span className="block size-8 rounded-full bg-zinc-200" />
            <span className="block h-3 w-32 rounded bg-zinc-200" />
          </div>
          <div className="h-0.5 bg-linear-to-r from-sky-700 via-sky-400 to-cyan-300" />
        </div>
        <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-3 px-4 py-4 sm:gap-4 sm:px-6 sm:py-6 md:flex-row">
          <div className={`hidden flex-col gap-3 p-3 md:flex md:w-60 md:shrink-0 ${ISLA}`}>
            {Array.from({ length: 8 }, (_, index) => (
              <div key={index} className="flex items-center gap-3">
                <Bloque className="size-6" />
                <Bloque className="h-3 flex-1" />
              </div>
            ))}
          </div>
          <div className={`flex min-w-0 flex-1 flex-col ${ISLA}`}>
            <div className={CABECERA_ISLA}>
              <Bloque className="h-5 w-28" />
            </div>
            <div className="flex flex-col gap-4 p-4 sm:p-6">
              <div className="flex gap-4">
                <Bloque className="h-10 w-12" />
                <div className="flex flex-1 flex-col gap-2">
                  <Bloque className="h-6 w-1/2" />
                  <Bloque className="h-4 w-4/5" />
                </div>
              </div>
              <Bloque className="h-32 w-full" />
              <Bloque className="h-16 w-full" />
              <Bloque className="h-10 w-36" />
            </div>
          </div>
          <div className={`hidden flex-col xl:flex xl:w-[22rem] xl:shrink-0 ${ISLA}`}>
            <div className={CABECERA_ISLA}>
              <Bloque className="h-5 w-20" />
            </div>
            <div className="flex flex-col gap-3 p-4">
              <Bloque className="h-12 w-3/4" />
              <Bloque className="ml-auto h-8 w-1/2" />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
