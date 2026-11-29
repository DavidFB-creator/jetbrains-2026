"use client";

import Link from "next/link";
import { BOTON_PRIMARIO, BOTON_SECUNDARIO } from "@/components/ui/estilos";
import { PaginaAviso } from "@/components/ui/pagina-aviso";
import { useT } from "@/lib/i18n/cliente";

/**
 * A screen that failed to load: same look as the app, in the chosen language, with «try again»
 * (re-fetches and re-renders the screen) and a way back. Never shows the error itself: it could
 * carry details meant for the server logs.
 */
export default function ErrorPantalla({ retry }: { error: unknown; retry: () => void }) {
  const t = useT();
  return (
    <>
      <title>{`${t("aviso.error.meta")} - ${t("comun.app")}`}</title>
      <PaginaAviso codigo={t("aviso.error.codigo")} titulo={t("aviso.error.titulo")} texto={t("aviso.error.texto")} kodee="asustado">
        <button type="button" onClick={() => retry()} className={`${BOTON_PRIMARIO} px-5 py-2.5`}>
          {t("aviso.error.reintentar")}
        </button>
        <Link href="/" className={`${BOTON_SECUNDARIO} px-5 py-2.5`}>
          {t("comun.volverInicio")}
        </Link>
      </PaginaAviso>
    </>
  );
}
