import type { Metadata } from "next";
import { Suspense } from "react";
import { FormularioFamilia } from "@/components/familia/entrar-form";
import { FONDO, ISLA } from "@/components/ui/estilos";
import { fuenteCodigo, fuenteTexto } from "@/components/ui/fuentes";
import { Kodee } from "@/components/ui/kodee";
import { LogoRadar } from "@/components/ui/iconos";
import { ScriptTema } from "@/components/ui/tema-script";

export const metadata: Metadata = { title: "Entrar como familia · Radar de clase" };

// The families' door (#200). Families open it on a phone, from the QR the teacher hands out
// (?codigo= fills the field): one column that fits at 375 px, in the theme they chose before.
export default function EntrarFamiliaPage() {
  return (
    <main
      data-tema-raiz
      suppressHydrationWarning
      className={`flex flex-1 flex-col items-center justify-center px-4 py-10 ${FONDO} ${fuenteCodigo.variable} ${fuenteTexto.className}`}
    >
      <ScriptTema />
      <div className={`flex w-full max-w-md flex-col items-center gap-5 p-6 sm:p-8 ${ISLA}`}>
        <Kodee pose="mono" size="md" />
        <header className="text-center">
          <p className="flex items-center justify-center gap-2 text-sm font-semibold text-zinc-600 dark:text-zinc-400">
            <LogoRadar className="size-5" />
            Radar de clase
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-balance">Hola, familia</h1>
          <p className="mt-2 text-zinc-700 dark:text-zinc-300">
            Con vuestro código veréis lo que vuestro hijo o hija ya ha entendido y podréis escribir al profe.
          </p>
        </header>
        {/* The form reads ?codigo= and ?siguiente= in the browser: the page itself stays static. */}
        <Suspense fallback={<p className="text-zinc-700 dark:text-zinc-300">Cargando…</p>}>
          <FormularioFamilia />
        </Suspense>
      </div>
    </main>
  );
}
