// Provisional home page from the scaffold (T01). The alumno role replaces it
// with the real entry screen (name + choose student or teacher).
export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-24 text-center">
      <h1 className="text-4xl font-semibold tracking-tight">Radar de clase</h1>
      <p className="max-w-md text-lg text-zinc-600 dark:text-zinc-400">
        Página provisional. Aquí irá la entrada para alumnos y profesor.
      </p>
    </main>
  );
}
