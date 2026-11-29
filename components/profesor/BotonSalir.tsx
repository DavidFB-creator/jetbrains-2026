"use client";

import { useState } from "react";
import { FOCO } from "@/components/ui/estilos";
import { useT } from "@/lib/i18n/cliente";
import { Boton } from "./Boton";

// The landing, not /profesor/entrar: in demo mode that door hands the cookie back at once,
// so «Surt» looked like it did nothing.
const DESPUES = "/";

/** «Salir» (#161): deletes the teacher's cookie and goes to the landing. */
export function BotonSalir() {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function salir() {
    setBusy(true);
    setError(false);
    try {
      const res = await fetch("/api/profesor/salir", { method: "POST" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      // A full load, not a client navigation: nothing of the panel stays in memory. And
      // replace(), so «Atrás» does not bring the panel (with its names) back on screen.
      window.location.replace(DESPUES);
    } catch {
      setError(true);
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex items-center gap-2">
      <Boton
        type="button"
        inactive={busy}
        onClick={salir}
        // Quiet, in the top bar next to the language switch.
        className={`rounded-md px-2 py-1 text-sm font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 ${FOCO}`}
      >
        {busy ? t("profesor.comun.saliendo") : t("profesor.comun.salir")}
      </Boton>
      {error && (
        <span role="alert" className="text-sm text-red-800">
          {t("profesor.comun.salirFallo")}
        </span>
      )}
    </span>
  );
}
