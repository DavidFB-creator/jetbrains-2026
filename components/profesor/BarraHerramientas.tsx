"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { FOCO } from "@/components/ui/estilos";
import { useT } from "@/lib/i18n/cliente";

/** The look of the tools in the teacher's title bar (Temporitzador, Pissarra…). */
export const ENLACE_BARRA = `inline-flex items-center rounded-md px-2 py-1 text-sm font-semibold text-zinc-800 hover:bg-zinc-100 hover:text-zinc-950 ${FOCO}`;

/** The event «A l'atzar» sends to the class view (the button is in the bar, the cards are not). */
export const EVENTO_AZAR = "brainstorm:clase-azar";

/** «Pantalla completa»: in the title bar of every teacher page, to project without the browser. */
export function BotonPantallaCompleta() {
  const t = useT();
  const [full, setFull] = useState(false);
  useEffect(() => {
    const sync = () => setFull(document.fullscreenElement !== null);
    sync();
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  return (
    <button
      type="button"
      aria-pressed={full}
      onClick={() => {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void document.documentElement.requestFullscreen?.().catch(() => undefined);
      }}
      className={ENLACE_BARRA}
    >
      {full ? t("profesor.clase.salirPantallaCompleta") : t("profesor.clase.pantallaCompleta")}
    </button>
  );
}

/** «A l'atzar»: only in «La classe»'s bar. The class view listens and picks a student. */
export function BotonAzar() {
  const t = useT();
  return (
    <button type="button" onClick={() => window.dispatchEvent(new Event(EVENTO_AZAR))} className={ENLACE_BARRA}>
      {t("profesor.clase.azar")}
    </button>
  );
}

/** Temporitzador, Pissarra and full screen: in the title bar of every teacher page. */
export function HerramientasDocente() {
  const t = useT();
  return (
    <>
      <Link href="/profesor/temporizador" className={ENLACE_BARRA}>
        {t("profesor.secciones.temporizador")}
      </Link>
      <Link href="/profesor/pizarra" className={ENLACE_BARRA}>
        {t("profesor.comun.pizarra")}
      </Link>
      <BotonPantallaCompleta />
    </>
  );
}
