import type { Metadata } from "next";
import Link from "next/link";
import { BotonImprimir } from "@/components/profesor/BotonImprimir";
import { InterruptorProyector } from "@/components/profesor/InterruptorProyector";
import { ResumenClase } from "@/components/profesor/ResumenClase";

export const metadata: Metadata = { title: "Resumen de la clase · Radar de clase" };

// Printed: no buttons and black text on white (every descendant, chips and code included).
export default function ResumenPage() {
  return (
    <main className="flex flex-1 flex-col gap-8 bg-zinc-50 px-6 py-8 text-zinc-950 sm:px-10 print:bg-white print:p-0 print:text-black print:**:bg-white! print:**:text-black!">
      <nav className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <Link href="/profesor" className="text-lg font-semibold text-sky-800 underline hover:text-sky-950">
          ← Volver al panel
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <InterruptorProyector />
          <BotonImprimir />
        </div>
      </nav>
      <header>
        <h1 className="text-4xl font-bold tracking-tight">Resumen de la clase</h1>
        <p className="mt-2 text-xl text-zinc-700">
          Lo que ha pasado hoy: cifras, errores, lo previsto para mañana y cada alumno.
        </p>
      </header>
      <ResumenClase />
    </main>
  );
}
