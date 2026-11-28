import type { Metadata } from "next";
import Link from "next/link";
import { BOTON_PRIMARIO } from "@/components/ui/estilos";
import { PaginaAviso } from "@/components/ui/pagina-aviso";

export const metadata: Metadata = { title: "Página no encontrada · Radar de clase" };

/** Any address that does not exist: same look as the app, in Spanish, with a way back. */
export default function NoEncontrada() {
  return (
    <PaginaAviso
      codigo="404"
      titulo="Esta página no está en el radar"
      texto="Puede que el enlace esté mal escrito o que la página ya no exista."
      kodee="caminando"
    >
      <Link href="/" className={`${BOTON_PRIMARIO} px-5 py-2.5`}>
        Volver al inicio
      </Link>
    </PaginaAviso>
  );
}
