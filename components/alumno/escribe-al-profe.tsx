"use client";

import { useRef } from "react";
import { PanelEscribir, useTutorias } from "@/components/familia/escribir-al-profe";
import { IconoCerrar, IconoSobre } from "@/components/familia/iconos";
import { BOTON_SECUNDARIO, FOCO_SOBRE_BARRA } from "@/components/ui/estilos";

/**
 * «Escribe al profe» (#200): a discreet link in the student's title bar that opens a panel of
 * its own (a side sheet; the whole screen on a phone) with the office hours, the form and the
 * student's messages. It never covers the exercise or the Tutor until the student opens it,
 * and it closes. A dot on the link when the teacher has answered and it has not been seen.
 */
export function EscribeAlProfe({ quien, aviso }: { quien: string; aviso?: string }) {
  const tutorias = useTutorias(false);
  const dialogo = useRef<HTMLDialogElement>(null);
  const nuevas = tutorias.sinVer.length;

  function abrir() {
    tutorias.mostrar(true);
    dialogo.current?.showModal();
  }

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={abrir}
        className={`relative inline-flex size-8 shrink-0 items-center justify-center gap-1.5 rounded-md text-sm text-zinc-300 hover:bg-white/10 hover:text-white xl:size-auto xl:px-2 xl:py-1.5 ${FOCO_SOBRE_BARRA}`}
      >
        <IconoSobre className="size-4" />
        <span className="max-xl:sr-only">Escribe al profe</span>
        {nuevas > 0 && (
          <>
            <span aria-hidden className="absolute top-1 right-1 size-2 rounded-full bg-emerald-400 ring-2 ring-[#111216]" />
            <span className="sr-only">: el profe te ha contestado</span>
          </>
        )}
      </button>

      <dialog
        ref={dialogo}
        aria-labelledby="escribe-titulo"
        onClose={() => tutorias.mostrar(false)}
        className="m-0 ml-auto h-dvh max-h-none w-full max-w-none border-l border-zinc-300/70 bg-[#eceef2] p-0 text-zinc-900 backdrop:bg-zinc-950/50 sm:w-[28rem] dark:border-white/[0.07] dark:bg-[#131417] dark:text-zinc-100"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between gap-3 border-b border-zinc-300/70 bg-white px-4 py-3 dark:border-white/[0.07] dark:bg-[#1b1c20]">
            <h2 id="escribe-titulo" className="flex items-center gap-2 text-lg font-bold">
              <IconoSobre className="size-5 text-violet-700 dark:text-violet-300" />
              Escribe al profe
            </h2>
            <form method="dialog">
              <button className={`${BOTON_SECUNDARIO} px-3 py-1.5 text-sm`}>
                <IconoCerrar className="size-4" />
                Cerrar
              </button>
            </form>
          </div>
          {/* A chat (#238): the conversation scrolls, and the box stays at the bottom. On a short
              screen (1280×720 at 125 %) the whole panel scrolls instead, so «Enviar» is never cut off. */}
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
            <p className="text-sm text-zinc-700 dark:text-zinc-300">
              Para dudas que no resuelve el Tutor o para contarle algo al profe. Lo lee en su horario de tutorías.
            </p>
            <div className="min-h-0 flex-1">
              <PanelEscribir quien={quien} tutorias={tutorias} aviso={aviso} llenar />
            </div>
          </div>
        </div>
      </dialog>
    </>
  );
}
