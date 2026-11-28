import { EntradaForm } from "@/components/alumno/entrada-form";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 px-6 py-24 text-center">
      <div className="flex flex-col gap-3">
        <h1 className="text-4xl font-semibold tracking-tight">Radar de clase</h1>
        <p className="max-w-md text-lg text-zinc-600 dark:text-zinc-400">
          Arregla, predice y ordena código con un tutor que te guía sin darte la solución.
        </p>
      </div>
      <EntradaForm />
    </main>
  );
}
