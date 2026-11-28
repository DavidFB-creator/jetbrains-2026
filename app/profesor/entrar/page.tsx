import type { Metadata } from "next";
import { FormularioEntrar } from "./formulario";

export const metadata: Metadata = { title: "Entrar como profesor · Radar de clase" };

// Minimal working form (#159); `profesor` will polish this screen.
export default function EntrarProfesorPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 bg-zinc-50 px-6 py-16 text-zinc-950">
      <h1 className="text-3xl font-bold tracking-tight">Panel del profesor</h1>
      <p className="max-w-md text-center text-lg text-zinc-700">
        Escribe el código de profesor. Lo da <code>npm run demo:preparar</code> al arrancar, o está en{" "}
        <code>PROFESOR_CODIGO</code> en <code>.env.local</code>.
      </p>
      <FormularioEntrar />
    </main>
  );
}
