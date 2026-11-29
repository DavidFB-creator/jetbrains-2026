"use client";

import { useSyncExternalStore, type ReactNode } from "react";

// A speech bubble (#290): a short hint that points at something on screen, with a button to close
// it. Seen once per browser: useUnaVez() remembers it in localStorage.

const EVENTO = "radar:globos";
/** Without storage (a private window that blocks it): remembered until the page reloads. */
const vistosSinStorage = new Set<string>();

function leer(clave: string): boolean {
  try {
    return localStorage.getItem(clave) === "1" || vistosSinStorage.has(clave);
  } catch {
    return vistosSinStorage.has(clave);
  }
}

/** Marks a hint as seen in this browser, from anywhere (opening the dressing room, for example). */
export function marcarVisto(clave: string): void {
  vistosSinStorage.add(clave);
  try {
    localStorage.setItem(clave, "1");
  } catch {
    // Remembered only in memory.
  }
  window.dispatchEvent(new Event(EVENTO));
}

function suscribir(aviso: () => void) {
  window.addEventListener(EVENTO, aviso);
  window.addEventListener("storage", aviso);
  return () => {
    window.removeEventListener(EVENTO, aviso);
    window.removeEventListener("storage", aviso);
  };
}

/**
 * [seen, mark as seen] for a hint shown once per browser. On the server and before hydrating it says
 * «seen», so nothing flashes in and out.
 */
export function useUnaVez(clave: string): [boolean, () => void] {
  const visto = useSyncExternalStore(suscribir, () => leer(clave), () => true);
  return [visto, () => marcarVisto(clave)];
}

/**
 * The bubble: white text on the app's blue, a little arrow towards what it talks about, and ×.
 * Where it goes is the caller's (`className`: `absolute top-full mt-3`, or in the flow).
 * `flecha`: «arriba» points up (the bubble is under its anchor), «abajo» points down.
 * `lado`: which end of the bubble the arrow sits at, over its anchor (the hand is on the right, #301).
 */
export function Globo({
  children,
  onCerrar,
  etiquetaCerrar,
  flecha = "arriba",
  lado = "izquierda",
  className = "",
  ...datos
}: {
  children: ReactNode;
  onCerrar: () => void;
  /** «Tanca», in the page's language. */
  etiquetaCerrar: string;
  flecha?: "arriba" | "abajo";
  lado?: "izquierda" | "derecha";
  className?: string;
  [data: `data-${string}`]: string;
}) {
  return (
    <div role="status" className={`z-40 w-max max-w-[16rem] ${className}`} {...datos}>
      <div className="relative flex items-start gap-2 rounded-xl bg-sky-700 py-2 pr-1.5 pl-3 text-sm font-semibold text-white shadow-lg">
        <span
          aria-hidden
          className={`absolute ${lado === "derecha" ? "right-4" : "left-4"} size-3 rotate-45 bg-sky-700 ${flecha === "arriba" ? "-top-1.5" : "-bottom-1.5"}`}
        />
        <p className="relative py-0.5">{children}</p>
        <button
          type="button"
          onClick={onCerrar}
          aria-label={etiquetaCerrar}
          className="relative grid size-6 shrink-0 place-items-center rounded-md text-base leading-none hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white"
        >
          <span aria-hidden>×</span>
        </button>
      </div>
    </div>
  );
}
