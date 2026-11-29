import type { Metadata } from "next";
import Link from "next/link";
import { BOTON_PRIMARIO } from "@/components/ui/estilos";
import { PaginaAviso } from "@/components/ui/pagina-aviso";
import { getT } from "@/lib/i18n/servidor";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: `${t("aviso.noEncontrada.meta")} · ${t("comun.app")}` };
}

/** Any address that does not exist: same look as the app, in the chosen language, with a way back. */
export default async function NoEncontrada() {
  const t = await getT();
  return (
    <PaginaAviso codigo="404" titulo={t("aviso.noEncontrada.titulo")} texto={t("aviso.noEncontrada.texto")} kodee="caminando">
      <Link href="/" className={`${BOTON_PRIMARIO} px-5 py-2.5`}>
        {t("comun.volverInicio")}
      </Link>
    </PaginaAviso>
  );
}
