import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ComoEntran } from "@/components/profesor/ComoEntran";
import { GruposClase } from "@/components/profesor/GruposClase";
import { GruposServidor } from "@/components/profesor/GruposServidor";
import { InterruptorProyector } from "@/components/profesor/InterruptorProyector";
import { MapaClase } from "@/components/profesor/MapaClase";
import { ParaMananaServidor } from "@/components/profesor/ParaMananaServidor";

export const metadata: Metadata = { title: "Profesor · Radar de clase" };

// Light, high-contrast colours on purpose: this screen is usually projected.
export default function ProfesorPage() {
  return (
    <main className="flex flex-1 flex-col gap-10 bg-zinc-50 px-6 py-8 text-zinc-950 sm:px-10">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-4xl font-bold tracking-tight">Mapa de la clase</h1>
          <p className="mt-2 text-xl text-zinc-700">Quién va bien, quién está trabajando y quién se ha atascado.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <ComoEntran />
          <Link
            href="/profesor/resumen"
            className="rounded-full bg-white px-4 py-2 text-lg font-semibold text-sky-900 ring-2 ring-sky-700 hover:bg-sky-50"
          >
            Resumen de la clase
          </Link>
          {/* Projecting in class: hide the names (also with ?proyector=1). */}
          <InterruptorProyector />
        </div>
      </header>
      <MapaClase />
      {/* While the saved explanations load, the groups already show (without them). */}
      <Suspense fallback={<GruposClase />}>
        <GruposServidor />
      </Suspense>
      <Suspense fallback={<p className="text-xl text-zinc-700">Cargando «Para mañana»…</p>}>
        <ParaMananaServidor />
      </Suspense>
    </main>
  );
}
