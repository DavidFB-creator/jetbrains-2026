"use client";

import { Globo, useUnaVez } from "@/components/ui/globo";
import { GLOBO_ALUMNITO, useMiAlumnito } from "./mi-alumnito";
import type { Clave } from "@/lib/i18n/tipos";
import { useT } from "@/lib/i18n/cliente";
import { useSyncExternalStore } from "react";
import { FOCO } from "@/components/ui/estilos";

// «Levantar la mano» (#222), on top of /api/mano (#219). One state for the button in the bar and
// the strip under it. Asked again every 15 s while the tab is visible: the teacher may lower it
// (one hand, or all of them) from the panel.

type Estado = { raised: boolean; cargando: boolean; error: string | null };
const EN_EL_SERVIDOR: Estado = { raised: false, cargando: true, error: null };
const CADA_MS = 15_000;
/** While the hand is up, the page says it is still open this often (HAND_PRESENCE_MS on the server). */
const PRESENCIA_MS = 20_000;

let estado: Estado = EN_EL_SERVIDOR;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;
let latido: ReturnType<typeof setInterval> | undefined;

/** «Still here» while the hand is up, even with the tab in the background; never raises it. */
async function seguirAqui() {
  if (!estado.raised) return;
  try {
    const res = await fetch("/api/mano", { method: "PATCH", cache: "no-store" });
    if (res.ok) set({ raised: ((await res.json()) as { raised: boolean }).raised });
  } catch {
    // Next time. If the page has really gone, the hand goes down on the server by itself.
  }
}

function set(cambio: Partial<Estado>) {
  estado = { ...estado, ...cambio };
  for (const l of listeners) l();
}

async function cargar() {
  try {
    const res = await fetch("/api/mano", { cache: "no-store" });
    if (res.ok) set({ raised: ((await res.json()) as { raised: boolean }).raised, cargando: false });
  } catch {
    // No answer this time: it stays as it was and asks again.
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    void cargar();
    timer = setInterval(() => {
      if (document.visibilityState === "visible") void cargar();
    }, CADA_MS);
    latido = setInterval(() => void seguirAqui(), PRESENCIA_MS);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      clearInterval(timer);
      clearInterval(latido);
    }
  };
}

async function cambiar(raised: boolean) {
  const antes = estado.raised;
  set({ raised, error: null }); // at once: the click feels immediate
  try {
    const res = await fetch("/api/mano", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ raised }),
    });
    if (!res.ok) throw new Error();
    set({ raised: ((await res.json()) as { raised: boolean }).raised });
    // From now on this hand follows the page: the first sign of life goes at once.
    if (raised) void seguirAqui();
  } catch {
    // A key of lib/i18n (#272): the store has no t(); AvisoMano says it in the student's language.
    set({ raised: antes, error: raised ? "alumno.mano.noLevanta" : "alumno.mano.noBaja" });
  }
}

const useMano = () => useSyncExternalStore(subscribe, () => estado, () => EN_EL_SERVIDOR);

/** A raised hand (outline, like the app's other icons). Decorative: the button says it in words. */
function IconoMano({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M18 11V6a2 2 0 0 0-4 0" />
      <path d="M14 10V4a2 2 0 0 0-4 0v2" />
      <path d="M10 10.5V6a2 2 0 0 0-4 0v8" />
      <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-6-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.83L7 15" />
    </svg>
  );
}

/** localStorage key: the hand's bubble has been seen (closed, or the hand raised once). */
const GLOBO_MANO = "radar.globo.mano";

/**
 * «Aixeca la mà» (#290): a big floating button, bottom right since #301, with a hand
 * and the words, instead of the ✋ of the bar. Amber while the hand is up. The words say what a
 * press will do; a status line tells screen readers that the teacher sees it. The first time, a
 * bubble next to it, but never at the same time as the alumnito's: after that one is gone.
 * It never covers the Tutor's box or «Envia»: the page leaves room for it at the bottom (pb-24), and
 * on wide screens the Tutor's column stops above it (app/alumno/page.tsx).
 */
export function ManoFlotante() {
  const t = useT();
  const { raised, cargando, error } = useMano();
  const { elegido } = useMiAlumnito();
  const [alumnitoVisto] = useUnaVez(GLOBO_ALUMNITO);
  const [visto, marcar] = useUnaVez(GLOBO_MANO);
  const globo = !visto && (elegido || alumnitoVisto);
  return (
    <div className="fixed right-4 bottom-4 z-30 flex flex-col items-end gap-3 sm:right-6 sm:bottom-6">
      {globo && (
        <Globo data-globo="mano" flecha="abajo" lado="derecha" onCerrar={marcar} etiquetaCerrar={t("alumno.cerrar")}>
          {t("alumno.globos.mano")}
        </Globo>
      )}
      {error && (
        <p role="alert" className="max-w-[16rem] rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-900 shadow ring-1 ring-red-200">
          {t(error as Clave)}
        </p>
      )}
      <button
        type="button"
        data-mano
        aria-disabled={cargando || undefined}
        onClick={() => {
          if (cargando) return;
          marcar();
          void cambiar(!raised);
        }}
        className={`inline-flex h-14 items-center gap-2.5 rounded-full px-5 text-base font-bold shadow-lg ring-1 transition-colors ${
          raised ? "bg-amber-400 text-zinc-950 ring-amber-500 hover:bg-amber-300" : "bg-white text-zinc-900 ring-zinc-300 hover:bg-zinc-50"
        } aria-disabled:opacity-60 ${FOCO}`}
      >
        <IconoMano className="size-6" />
        {raised ? t("alumno.mano.bajar") : t("alumno.mano.levantar")}
      </button>
      <p role="status" className="sr-only">
        {raised ? t("alumno.mano.ve") : ""}
      </p>
    </div>
  );
}
