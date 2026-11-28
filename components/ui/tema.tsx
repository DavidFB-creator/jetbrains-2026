"use client";

import { useEffect, useSyncExternalStore } from "react";
import { FOCO_SOBRE_BARRA } from "./estilos";
import { IconoLuna, IconoSol } from "./iconos";
import { CLAVE_TEMA } from "./tema-script";

type Tema = "light" | "dark";

// Next keeps the previous page mounted (hidden) after moving to another, so
// there can be more than one <main data-tema-raiz>: they all follow the theme.
const raices = () => [...document.querySelectorAll<HTMLElement>("[data-tema-raiz]")];
const sistema = () => window.matchMedia("(prefers-color-scheme: dark)");

function guardado(): Tema | null {
  try {
    const value = localStorage.getItem(CLAVE_TEMA);
    return value === "light" || value === "dark" ? value : null;
  } catch {
    return null; // storage blocked: the system theme is used
  }
}

function temaActual(): Tema {
  const forced = raices()[0]?.dataset.theme;
  if (forced === "light" || forced === "dark") return forced;
  return sistema().matches ? "dark" : "light";
}

const listeners = new Set<() => void>();

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const query = sistema();
  query.addEventListener("change", onChange);
  return () => {
    listeners.delete(onChange);
    query.removeEventListener("change", onChange);
  };
}

function aplicar(tema: Tema) {
  for (const element of raices()) element.setAttribute("data-theme", tema);
  try {
    localStorage.setItem(CLAVE_TEMA, tema);
  } catch {
    // Not remembered, but it still changes now.
  }
  for (const listener of listeners) listener();
}

/**
 * Light / dark switch for the title bar. Starts with the system theme; the
 * choice is remembered in this browser. On the server it renders an empty slot
 * of the same size, because only the browser knows the theme.
 */
export function BotonTema() {
  const tema = useSyncExternalStore(subscribe, temaActual, () => null);

  // After moving between pages in the app, the new page's <main> has not run
  // its script (React does not run inserted scripts): apply the choice here.
  useEffect(() => {
    const chosen = guardado();
    if (chosen && raices().some((element) => element.dataset.theme !== chosen)) aplicar(chosen);
  }, []);

  if (tema === null) return <span aria-hidden className="size-8 shrink-0" />;
  const oscuro = tema === "dark";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={oscuro}
      aria-label="Tema oscuro"
      title={oscuro ? "Cambiar a tema claro" : "Cambiar a tema oscuro"}
      onClick={() => aplicar(oscuro ? "light" : "dark")}
      className={`flex size-8 shrink-0 items-center justify-center rounded-md text-zinc-300 transition-colors hover:bg-white/10 hover:text-white ${FOCO_SOBRE_BARRA}`}
    >
      {oscuro ? <IconoLuna className="size-4" /> : <IconoSol className="size-4" />}
    </button>
  );
}
