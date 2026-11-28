"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FOCO_SOBRE_BARRA } from "@/components/ui/estilos";
import { IconoSalir } from "./iconos";

/** «Salir»: deletes the family cookie (POST /api/familia/salir) and goes back to the door. */
export function BotonSalirFamilia() {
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
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-sm font-semibold text-zinc-200 hover:bg-white/10 hover:text-white disabled:opacity-60 ${FOCO_SOBRE_BARRA}`}
    >
      <IconoSalir className="size-4" />
      Salir
    </button>
  );
}
