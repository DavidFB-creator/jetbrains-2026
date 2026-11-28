"use client";

import { useSyncExternalStore } from "react";
import { FOCO, FOCO_SOBRE_BARRA } from "@/components/ui/estilos";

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
    set({ raised: antes, error: raised ? "No se ha podido levantar la mano. Prueba otra vez." : "No se ha podido bajar la mano. Prueba otra vez." });
  }
}

const useMano = () => useSyncExternalStore(subscribe, () => estado, () => EN_EL_SERVIDOR);

/**
 * In the student's bar: a toggle button with one name, «Levantar la mano», and aria-pressed
 * (pressed = the hand is up). The text shows from very wide screens; before, the ✋ and its tooltip.
 */
export function BotonMano({ texto = false }: { texto?: boolean }) {
  const { raised, cargando } = useMano();
  return (
    <button
      type="button"
      aria-pressed={raised}
      aria-disabled={cargando || undefined}
      onClick={() => !cargando && void cambiar(!raised)}
      title={raised ? "Tienes la mano levantada: pulsa para bajarla" : "Levantar la mano"}
      className={`inline-flex min-w-8 shrink-0 items-center justify-center gap-1.5 rounded-md text-sm text-zinc-300 hover:bg-white/10 hover:text-white aria-pressed:bg-amber-400 aria-pressed:font-semibold aria-pressed:text-zinc-950 aria-pressed:hover:bg-amber-300 ${texto ? "h-10 border border-white/15 px-3" : "h-8 px-1.5 2xl:px-2"} ${FOCO_SOBRE_BARRA}`}
    >
      <span aria-hidden className="text-base leading-none">
        ✋
      </span>
      <span className={texto ? "" : "max-2xl:sr-only"}>Levantar la mano</span>
    </button>
  );
}

/** Under the bar, while the hand is up (or if raising it failed): what is going on, and lowering it. */
export function AvisoMano() {
  const { raised, error } = useMano();
  return (
    <div role="status">
      {(raised || error) && (
        <div
          className={`border-b ${error ? "border-red-200 bg-red-50 text-red-900 dark:border-red-400/25 dark:bg-red-400/10 dark:text-red-200" : "border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-100"}`}
        >
          <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 sm:px-6">
            <span aria-hidden>{error ? "⚠️" : "✋"}</span>
            <p className="flex-1 text-sm font-semibold">{error ?? "El profe ve que tienes la mano levantada."}</p>
            {raised && (
              <button
                type="button"
                onClick={() => void cambiar(false)}
                className={`rounded-md text-sm font-semibold text-amber-900 underline underline-offset-4 hover:text-amber-950 dark:text-amber-200 dark:hover:text-white ${FOCO}`}
              >
                Bajar la mano
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
