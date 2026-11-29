"use client";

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

let estado: Estado = EN_EL_SERVIDOR;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;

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
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) clearInterval(timer);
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
  } catch {
    // A key of lib/i18n (#272): the store has no t(); AvisoMano says it in the student's language.
    set({ raised: antes, error: raised ? "alumno.mano.noLevanta" : "alumno.mano.noBaja" });
  }
}

const useMano = () => useSyncExternalStore(subscribe, () => estado, () => EN_EL_SERVIDOR);

/**
 * In the student's bar: a toggle button with one name, «Levantar la mano», and aria-pressed
 * (pressed = the hand is up). The text shows from very wide screens; before, the ✋ and its tooltip.
 */
export function BotonMano({ texto = false }: { texto?: boolean }) {
  const t = useT();
  const { raised, cargando } = useMano();
  return (
    <button
      type="button"
      aria-pressed={raised}
      aria-disabled={cargando || undefined}
      onClick={() => !cargando && void cambiar(!raised)}
      title={raised ? t("alumno.mano.levantada") : t("alumno.mano.levantar")}
      className={`inline-flex min-w-8 shrink-0 items-center justify-center gap-1.5 rounded-md text-sm text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950 aria-pressed:bg-amber-400 aria-pressed:font-semibold aria-pressed:text-zinc-950 aria-pressed:hover:bg-amber-300 ${texto ? "h-10 border border-zinc-300 px-3" : "h-8 px-1.5 2xl:px-2"} ${FOCO}`}
    >
      <span aria-hidden className="text-base leading-none">
        ✋
      </span>
      <span className={texto ? "" : "max-2xl:sr-only"}>{t("alumno.mano.levantar")}</span>
    </button>
  );
}

/** Under the bar, while the hand is up (or if raising it failed): what is going on, and lowering it. */
export function AvisoMano() {
  const t = useT();
  const { raised, error } = useMano();
  return (
    <div role="status">
      {(raised || error) && (
        <div
          className={`border-b ${error ? "border-red-200 bg-red-50 text-red-900" : "border-amber-200 bg-amber-50 text-amber-950"}`}
        >
          <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 sm:px-6">
            <span aria-hidden>{error ? "⚠️" : "✋"}</span>
            <p className="flex-1 text-sm font-semibold">{error ? t(error as Clave) : t("alumno.mano.ve")}</p>
            {raised && (
              <button
                type="button"
                onClick={() => void cambiar(false)}
                className={`rounded-md text-sm font-semibold text-amber-900 underline underline-offset-4 hover:text-amber-950 ${FOCO}`}
              >
                {t("alumno.mano.bajar")}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
