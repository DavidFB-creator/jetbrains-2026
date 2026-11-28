import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FormularioEntrar } from "./formulario";

export const metadata: Metadata = { title: "Entrar como profesor · Radar de clase" };

// Light, high-contrast and big on purpose: this screen may be projected (#161).
export default function EntrarProfesorPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center bg-zinc-50 px-6 py-12 text-zinc-950">
      <div className="flex w-full max-w-lg flex-col gap-6 rounded-2xl bg-white p-8 shadow-sm ring-1 ring-zinc-300">
        <header>
          <h1 className="text-4xl font-bold tracking-tight">Panel del profesor</h1>
          <p className="mt-2 text-xl text-zinc-700">
            El mapa de la clase, los errores repetidos y las fichas solo los ve el profesor.
          </p>
        </header>
        {/* The form reads ?siguiente= in the browser: the page itself stays static. */}
        <Suspense fallback={<p className="text-lg text-zinc-700">Cargando…</p>}>
          <FormularioEntrar />
        </Suspense>
      </div>
      <Link href="/" className="mt-6 text-lg font-medium text-sky-800 underline hover:text-sky-950">
        ← Volver a la portada
      </Link>
    </main>
  );
}
