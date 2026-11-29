import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { FormularioFamilia, FormularioFamiliaNombre } from "@/components/familia/entrar-form";
import { FONDO, ISLA } from "@/components/ui/estilos";
import { SelectorIdioma } from "@/components/ui/selector-idioma";
import { fuenteCodigo, fuenteTexto } from "@/components/ui/fuentes";
import { Kodee } from "@/components/ui/kodee";
import { classStudents } from "@/lib/familia/servidor";
import { getT } from "@/lib/i18n/servidor";
import { modoDemo } from "@/lib/profesor/acceso";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("familia.meta.entrar") };
}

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
        <Suspense fallback={null}>
          <Cabecera />
        </Suspense>
        {/* Code or, in MODO_DEMO (#285), the student's name: decided per request, inside Suspense. */}
        <Suspense fallback={null}>
          <Formulario />
        </Suspense>
      </div>
    </main>
  );
}

/** The greeting, in the language of the cookie (#272): it reads it, so it goes inside Suspense. */
async function Cabecera() {
  await connection();
  const t = await getT();
  return (
    <header className="text-center">
      <p className="text-sm font-semibold text-zinc-600">{t("comun.app")}</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-balance">{t("familia.entrar.hola")}</h1>
      <p className="mt-2 text-zinc-700">{t(modoDemo() ? "familia.entrar.textoNombre" : "familia.entrar.texto")}</p>
    </header>
  );
}

/** The code form or, in MODO_DEMO (#285), the name form with the class's names as suggestions. */
async function Formulario() {
  await connection();
  if (!modoDemo()) return <FormularioFamilia />;
  const nombres = [...new Set((await classStudents()).map((s) => s.name))];
  return <FormularioFamiliaNombre nombres={nombres} />;
}
