"use client";

import { useEffect, useRef, useState } from "react";
import { IconoCerrar, IconoPizarra } from "@/components/pizarra/iconos";
import { Lienzo } from "@/components/pizarra/lienzo";
import { strokesSchema, type WhiteboardResponse } from "@/components/pizarra/trazos";
import { APARECE, BOTON_SECUNDARIO, FOCO, ISLA } from "@/components/ui/estilos";

/** How often the student's screen asks whether the teacher is sharing the whiteboard. */
export const CADA_MS = 2000;

/**
 * «El profe está usando la pizarra» (#201): a thin strip under the title bar while the
 * teacher shares the whiteboard, which opens it read only in a dialog. It never covers the
 * exercise or the Tutor by itself: the student opens it and closes it.
 */
export function AvisoPizarra() {
  const [pizarra, setPizarra] = useState<WhiteboardResponse>({ shared: false });
  const [abierta, setAbierta] = useState(false);
  const dialogo = useRef<HTMLDialogElement>(null);

  // Asks every 2 s while the tab is visible; 304 when nothing changed (no strokes sent again).
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let etag: string | null = null;

    async function load() {
      clearTimeout(timer);
      if (document.visibilityState === "visible") {
        try {
          const res = await fetch("/api/pizarra", { cache: "no-store", headers: etag ? { "if-none-match": etag } : {} });
          if (res.status === 200) {
            const data = (await res.json()) as WhiteboardResponse;
            const strokes = data.shared ? strokesSchema.safeParse(data.strokes) : null;
            if (!cancelled) {
              etag = res.headers.get("etag");
              setPizarra(data.shared && strokes?.success ? { ...data, strokes: strokes.data } : { shared: false });
            }
          }
        } catch {
          // No answer this time: the strip stays as it was and it asks again.
        }
      }
      if (!cancelled) timer = setTimeout(load, CADA_MS);
    }
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };

    void load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  function abrir() {
    setAbierta(true);
    dialogo.current?.showModal();
  }

  return (
    <>
      {/* Always in the page, so screen readers hear the strip when it appears. */}
      <div role="status">
        {pizarra.shared && (
          <div
            className={`border-b border-sky-200 bg-sky-50 text-sky-950 dark:border-sky-400/20 dark:bg-sky-400/10 dark:text-sky-100 ${APARECE}`}
          >
            <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 sm:px-6">
              <IconoPizarra className="size-5 shrink-0 text-sky-700 dark:text-sky-300" />
              <p className="flex-1 text-sm font-semibold">El profe está usando la pizarra</p>
              <button
                type="button"
                onClick={abrir}
                className={`rounded-md text-sm font-semibold text-sky-800 underline underline-offset-4 hover:text-sky-950 dark:text-sky-300 dark:hover:text-white ${FOCO}`}
              >
                Ver la pizarra
              </button>
            </div>
          </div>
        )}
      </div>

      <dialog
        ref={dialogo}
        aria-labelledby="pizarra-titulo"
        onClose={() => setAbierta(false)}
        className={`${ISLA} m-auto w-[min(72rem,calc(100vw-1.5rem))] max-w-none p-0 text-zinc-900 backdrop:bg-zinc-950/60 dark:text-zinc-100`}
      >
        <div className="flex items-center justify-between gap-3 border-b border-zinc-200 px-4 py-2.5 dark:border-white/[0.07]">
          <h2 id="pizarra-titulo" className="flex items-center gap-2 text-base font-semibold">
            <IconoPizarra className="size-5 text-sky-700 dark:text-sky-300" />
            Pizarra del profe
          </h2>
          <form method="dialog">
            <button className={`${BOTON_SECUNDARIO} px-3 py-1.5 text-sm`}>
              <IconoCerrar className="size-4" />
              Cerrar
            </button>
          </form>
        </div>
        <div className="p-3 sm:p-4">
          {pizarra.shared ? (
            <>
              {/* As big as it fits on the screen, always 16:9 like the teacher's. */}
              <Lienzo
                strokes={abierta ? pizarra.strokes : []}
                label="Pizarra del profesor"
                className="mx-auto w-[min(100%,calc((100dvh-9rem)*16/9))]"
              >
                {pizarra.strokes.length === 0 && (
                  <p className="absolute inset-0 grid place-items-center text-lg font-semibold text-zinc-500 dark:text-zinc-400">
                    El profe aún no ha dibujado nada
                  </p>
                )}
              </Lienzo>
              <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
                Se actualiza sola mientras el profe dibuja. Solo puedes mirarla.
              </p>
            </>
          ) : (
            <p className="py-10 text-center text-zinc-700 dark:text-zinc-300">El profe ha dejado de compartir la pizarra.</p>
          )}
        </div>
      </dialog>
    </>
  );
}
