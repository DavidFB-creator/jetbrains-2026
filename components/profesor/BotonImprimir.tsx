"use client";

import { BOTON_PRIMARIO } from "@/components/ui/estilos";
import { IconoImprimir } from "@/components/ui/iconos";

/** Opens the browser's print dialog (also «Guardar como PDF»). */
export function BotonImprimir() {
  return (
    <button type="button" onClick={() => window.print()} className={`${BOTON_PRIMARIO} px-4 py-2 text-lg`}>
      <IconoImprimir />
      Imprimir o guardar como PDF
    </button>
  );
}
