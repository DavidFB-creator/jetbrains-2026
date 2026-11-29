"use client";

import { useState } from "react";
import { FOCO } from "@/components/ui/estilos";
import { useT } from "@/lib/i18n/cliente";

/** «Surt», like the teacher's: quiet, next to the language switch. Deletes the cookie and goes to the landing. */
export function BotonSalirAlumno() {
  const t = useT();
  const [saliendo, setSaliendo] = useState(false);
  async function salir() {
    setSaliendo(true);
    try {
      await fetch("/api/alumno/salir", { method: "POST" });
    } finally {
      window.location.replace("/");
    }
  }
  return (
    <button
      type="button"
      onClick={() => void salir()}
      disabled={saliendo}
      className={`shrink-0 rounded-md px-2 py-1 text-sm font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 disabled:opacity-50 ${FOCO}`}
    >
      {t("alumno.salir")}
    </button>
  );
}
