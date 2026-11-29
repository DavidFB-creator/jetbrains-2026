import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FONDO, FOCO, ISLA } from "@/components/ui/estilos";
import { SelectorIdioma } from "@/components/ui/selector-idioma";
import { fuenteCodigo, fuenteTexto } from "@/components/ui/fuentes";
import { getT } from "@/lib/i18n/servidor";
import { FormularioEntrar } from "./formulario";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: `${t("profesor.entrar.meta")} · ${t("comun.app")}` };
}

// Light, high-contrast and big on purpose: this screen may be projected (#161).
// Same canvas, panel and fonts as the rest of the app (#173).
export default async function EntrarProfesorPage() {
  const t = await getT();
  return (
    <main
      className={`flex flex-1 flex-col items-center justify-center px-6 py-12 text-zinc-950 ${FONDO} ${fuenteCodigo.variable} ${fuenteTexto.className}`}
    >
      <div className={`flex w-full max-w-lg flex-col gap-6 p-8 ${ISLA}`}>
        {/* No title bar on this door: the language selector goes at the top of the panel (#265). */}
        <SelectorIdioma className="-mb-4 self-end" />
        <header>
          <h1 className="text-4xl font-bold tracking-tight">{t("profesor.entrar.titulo")}</h1>
          <p className="mt-2 text-xl text-zinc-700">
            {t("profesor.entrar.texto")}
          </p>
        </header>
        {/* The form reads ?siguiente= in the browser: the page itself stays static. */}
        <Suspense fallback={<p className="text-lg text-zinc-700">{t("comun.cargando")}</p>}>
          <FormularioEntrar />
        </Suspense>
      </div>
      <Link href="/" className={`mt-6 rounded text-lg font-medium text-sky-800 underline hover:text-sky-950 ${FOCO}`}>
        {t("profesor.entrar.volverPortada")}
      </Link>
    </main>
  );
}
