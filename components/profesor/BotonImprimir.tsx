"use client";

import { BOTON_PRIMARIO } from "@/components/ui/estilos";
import { IconoImprimir } from "@/components/ui/iconos";
import { useT } from "@/lib/i18n/cliente";

/** Opens the browser's print dialog (also «Guardar como PDF»). */
export function BotonImprimir() {
  const t = useT();
  return (
    <button type="button" onClick={() => window.print()} className={`${BOTON_PRIMARIO} px-4 py-2 text-lg`}>
      <IconoImprimir />
      {t("profesor.comun.imprimir")}
    </button>
  );
}
