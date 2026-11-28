"use client";

import Link from "next/link";
import { BOTON_PRIMARIO, BOTON_SECUNDARIO } from "@/components/ui/estilos";
import { PaginaAviso } from "@/components/ui/pagina-aviso";

/**
 * A screen that failed to load: same look as the app, in Spanish, with «try
 * again» (re-fetches and re-renders the screen) and a way back. Never shows
 * the error itself: it could carry details meant for the server logs.
 */
export default function ErrorPantalla({ retry }: { error: unknown; retry: () => void }) {
  return (
    <>
      <title>Algo ha fallado · Radar de clase</title>
      <PaginaAviso
        codigo="Error"
        titulo="Algo ha fallado al cargar esta pantalla"
        texto="Puede ser un corte momentáneo. Prueba otra vez; si sigue pasando, vuelve al inicio."
        kodee="asustado"
      >
        <button type="button" onClick={() => retry()} className={`${BOTON_PRIMARIO} px-5 py-2.5`}>
          Probar otra vez
        </button>
        <Link href="/" className={`${BOTON_SECUNDARIO} px-5 py-2.5`}>
          Volver al inicio
        </Link>
      </PaginaAviso>
    </>
  );
}
