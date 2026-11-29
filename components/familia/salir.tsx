"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FOCO } from "@/components/ui/estilos";
import { useT } from "@/lib/i18n/cliente";

/** «Salir»: deletes the family cookie (POST /api/familia/salir) and goes back to the door. */
export function BotonSalirFamilia() {
  const t = useT();
  const router = useRouter();
  const [saliendo, setSaliendo] = useState(false);
  async function salir() {
    setSaliendo(true);
    try {
      await fetch("/api/familia/salir", { method: "POST" });
    } finally {
      router.replace("/familia/entrar");
    }
  }
  return (
    <button
      type="button"
      onClick={() => void salir()}
      disabled={saliendo}
      className={`shrink-0 rounded-md px-2 py-1 text-sm font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 disabled:opacity-50 ${FOCO}`}
    >
      {t("familia.salir")}
    </button>
  );
}
