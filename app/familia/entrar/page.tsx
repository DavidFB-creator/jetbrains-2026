import type { Metadata } from "next";
import { Suspense } from "react";
import { FormularioFamilia } from "@/components/familia/entrar-form";
import { FONDO, ISLA } from "@/components/ui/estilos";
import { SelectorIdioma } from "@/components/ui/selector-idioma";
import { fuenteCodigo, fuenteTexto } from "@/components/ui/fuentes";
import { Kodee } from "@/components/ui/kodee";

export const metadata: Metadata = { title: "Entrar como familia · Radar de clase" };

// The families' door (#200). Families open it on a phone, from the QR the teacher hands out
// (?codigo= fills the field): one column that fits at 375 px.
export default function EntrarFamiliaPage() {
  return (
    <main
      className={`flex flex-1 flex-col items-center justify-center px-4 py-10 ${FONDO} ${fuenteCodigo.variable} ${fuenteTexto.className}`}
    >
      <div className={`flex w-full max-w-md flex-col items-center gap-5 p-6 sm:p-8 ${ISLA}`}>
        {/* No title bar on this door: the language selector goes at the top of the panel (#265). */}
        <SelectorIdioma className="self-end" />
        <Kodee pose="mono" size="md" />
        <header className="text-center">
          <p className="text-sm font-semibold text-zinc-600">Radar de clase</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-balance">Hola, familia</h1>
          <p className="mt-2 text-zinc-700">
            Con vuestro código veréis lo que vuestro hijo o hija ya ha entendido y podréis escribir al profe.
          </p>
        </header>
        {/* The form reads ?codigo= and ?siguiente= in the browser: the page itself stays static. */}
        <Suspense fallback={<p className="text-zinc-700">Cargando…</p>}>
          <FormularioFamilia />
        </Suspense>
      </div>
    </main>
  );
}
