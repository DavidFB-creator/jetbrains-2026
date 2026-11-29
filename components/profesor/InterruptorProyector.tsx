"use client";

import { useEffect } from "react";
import { BOTON_PRIMARIO, BOTON_SECUNDARIO } from "@/components/ui/estilos";
import { useT } from "@/lib/i18n/cliente";
import { setProjectorMode, useProjectorMode } from "./modo-proyector";

/** «Modo proyector»: hides the students' names behind stable aliases. */
export function InterruptorProyector() {
  const t = useT();
  const on = useProjectorMode();

  // Opening /profesor?proyector=1 turns the mode on and remembers it, like the switch.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("proyector") === "1") setProjectorMode(true);
  }, []);

  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => setProjectorMode(!on)}
      // Compact, like the rest of the header (#241); filled while it is on, so it is seen from afar.
      className={`${on ? BOTON_PRIMARIO : BOTON_SECUNDARIO} px-3 py-1.5 text-base`}
    >
      <span
        aria-hidden
        className={`relative inline-block h-5 w-9 rounded-full motion-safe:transition-colors ${on ? "bg-white/40" : "bg-zinc-300"}`}
      >
        <span
          className={`absolute top-0.5 size-4 rounded-full bg-white shadow motion-safe:transition-all ${on ? "left-[1.125rem]" : "left-0.5"}`}
        />
      </span>
      {on ? t("profesor.comun.proyectorOculto") : t("profesor.comun.proyector")}
    </button>
  );
}
