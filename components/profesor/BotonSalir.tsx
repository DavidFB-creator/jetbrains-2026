"use client";

import { useState } from "react";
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
        className="inline-flex items-center rounded-md bg-white px-3 py-1.5 text-base font-semibold text-zinc-900 ring-1 ring-zinc-500 hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
      >
        {busy ? "Saliendo…" : "Salir"}
      </Boton>
      {error && (
        <span role="alert" className="text-base text-red-800">
          No se ha podido salir. Prueba otra vez.
        </span>
      )}
    </span>
  );
}
