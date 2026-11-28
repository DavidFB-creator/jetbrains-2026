"use client";

import { useState } from "react";
import { FOCO } from "@/components/ui/estilos";
import { Boton } from "./Boton";

const LOGIN_PATH = "/profesor/entrar";

/** «Salir» (#161): deletes the teacher's cookie and goes to /profesor/entrar. */
export function BotonSalir() {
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
      window.location.replace(LOGIN_PATH);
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
        // Like the other header buttons (#173), in grey: it leaves the panel, it does not open anything.
        className={`rounded-full bg-white px-4 py-2 text-lg font-semibold text-zinc-900 ring-2 ring-zinc-400 hover:bg-zinc-100 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 dark:bg-[#1b1c20] dark:text-zinc-100 dark:ring-white/25 dark:hover:bg-white/5 ${FOCO}`}
      >
        {busy ? "Saliendo…" : "Salir"}
      </Boton>
      {error && (
        <span role="alert" className="text-base text-red-800 dark:text-red-300">
          No se ha podido salir. Prueba otra vez.
        </span>
      )}
    </span>
  );
}
