import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { DiarioDeClase } from "@/components/familia/diario";
import { EscribirAlProfe } from "@/components/familia/escribir-al-profe";
import { IconoBombilla, IconoBrote, IconoDiario, IconoSobre } from "@/components/familia/iconos";
import { BotonSalirFamilia } from "@/components/familia/salir";
import { ultimoDia } from "@/components/familia/tutorias";
import { BARRA, FONDO, ISLA } from "@/components/ui/estilos";
import { fuenteCodigo, fuenteTexto } from "@/components/ui/fuentes";
import { LogoRadar } from "@/components/ui/iconos";
import { BotonTema } from "@/components/ui/tema";
import { ScriptTema } from "@/components/ui/tema-script";
import { listarEntradas } from "@/lib/diario/servidor";
import { getFamily, getFamilySummary } from "@/lib/familia/servidor";
import type { FamilySummary } from "@/lib/familia/resumen";

export const metadata: Metadata = { title: "Familia · Radar de clase" };

// What a family sees (#200), on top of GET /api/familia/resumen (lib/familia, #198): only the
// good and the general. What the child has understood, what they are working on with an idea
// for home, and a way to write to the teacher in office hours. Never the diagnosis, the
// solution, the code or anything about other students; no points, averages or rankings.
export default function FamiliaPage() {
  return (
    <main
      data-tema-raiz
      suppressHydrationWarning
      className={`flex flex-1 flex-col ${FONDO} ${fuenteCodigo.variable} ${fuenteTexto.className}`}
    >
      <ScriptTema />
      <Suspense fallback={<p className="p-6 text-zinc-700 dark:text-zinc-300">Cargando…</p>}>
        <AreaFamilia />
      </Suspense>
    </main>
  );
}

async function AreaFamilia() {
  // At request time (the family's cookie, the current time).
  await connection();
  // proxy.ts only checks that the cookie is well formed: here, that its code is still active.
  const family = await getFamily();
  if (!family) redirect("/familia/entrar");
  const [summary, diario] = await Promise.all([getFamilySummary(family.studentId), listarEntradas()]);
  if (!summary) redirect("/familia/entrar");
  const nombre = summary.student.name;

  return (
    <>
      <header className={BARRA}>
        <div className="mx-auto flex w-full max-w-3xl items-center gap-2 px-4 py-2.5 sm:gap-3 sm:px-6">
          <LogoRadar className="size-7 shrink-0" />
          <p className="hidden text-sm font-semibold whitespace-nowrap text-zinc-300 sm:block">Radar de clase</p>
          <span aria-hidden className="hidden h-4 w-px bg-white/15 sm:block" />
          <p className="min-w-0 flex-1 truncate text-sm font-semibold">Familia de {nombre}</p>
          <BotonTema />
          <BotonSalirFamilia />
        </div>
        <div aria-hidden className="h-0.5 bg-linear-to-r from-sky-700 via-sky-400 to-cyan-300" />
      </header>

      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-balance">Hola, familia de {nombre}</h1>
          <p className="mt-2 text-zinc-700 dark:text-zinc-300">
            {summary.lastActivity
              ? `El último día que trabajó en clase fue ${ultimoDia(summary.lastActivity, new Date(), summary.officeHours.timeZone)}.`
              : "Todavía no ha empezado a trabajar en clase."}
          </p>
        </div>

        <Seccion
          id="diario"
          titulo="Diario de clase"
          icono={<IconoDiario className="size-5" />}
          color="border-t-amber-500 dark:border-t-amber-400"
          tesela="bg-amber-100 text-amber-800 ring-amber-200 dark:bg-amber-400/15 dark:text-amber-300 dark:ring-amber-400/30"
        >
          <DiarioDeClase entradas={diario} timeZone={summary.officeHours.timeZone} />
        </Seccion>

        <Seccion
          id="entendido"
          titulo="Lo que ya ha entendido"
          icono={<IconoBombilla className="size-5" />}
          color="border-t-emerald-500 dark:border-t-emerald-400"
          tesela="bg-emerald-100 text-emerald-800 ring-emerald-200 dark:bg-emerald-400/15 dark:text-emerald-300 dark:ring-emerald-400/30"
        >
          <Entendido solved={summary.solved} />
        </Seccion>

        <Seccion
          id="trabajando"
          titulo="En qué está trabajando"
          icono={<IconoBrote className="size-5" />}
          color="border-t-sky-500 dark:border-t-sky-400"
          tesela="bg-sky-100 text-sky-800 ring-sky-200 dark:bg-sky-400/15 dark:text-sky-300 dark:ring-sky-400/30"
        >
          <Trabajando working={summary.working} />
        </Seccion>

        <Seccion
          id="escribir"
          titulo="Escribir al profe"
          icono={<IconoSobre className="size-5" />}
          color="border-t-violet-500 dark:border-t-violet-400"
          tesela="bg-violet-100 text-violet-800 ring-violet-200 dark:bg-violet-400/15 dark:text-violet-300 dark:ring-violet-400/30"
        >
          <EscribirAlProfe quien={`la familia de ${nombre}`} />
        </Seccion>

        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Aquí solo aparece lo de {nombre}: nunca se compara con el resto de la clase.
        </p>
      </div>
    </>
  );
}

function Seccion({
  id,
  titulo,
  icono,
  color,
  tesela,
  children,
}: {
  id: string;
  titulo: string;
  icono: ReactNode;
  color: string;
  tesela: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={`${id}-titulo`} className={`${ISLA} border-t-[3px] ${color} p-4 sm:p-6`}>
      <h2 id={`${id}-titulo`} className="mb-4 flex items-center gap-3 text-xl font-bold">
        <span aria-hidden className={`grid size-9 shrink-0 place-items-center rounded-lg ring-1 ${tesela}`}>
          {icono}
        </span>
        {titulo}
      </h2>
      {children}
    </section>
  );
}

function Entendido({ solved }: { solved: FamilySummary["solved"] }) {
  if (solved.length === 0) {
    return (
      <p className="text-zinc-700 dark:text-zinc-300">
        Todavía no ha resuelto ningún ejercicio. Aquí irá apareciendo lo que vaya entendiendo.
      </p>
    );
  }
  return (
    <ul className="flex flex-col gap-3">
      {solved.map((s) => (
        <li key={s.exerciseId} className="flex gap-3">
          <span aria-hidden className="mt-2 size-2 shrink-0 rounded-full bg-emerald-500" />
          <div>
            <p>{s.understood}</p>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">En «{s.title}»</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Trabajando({ working }: { working: FamilySummary["working"] }) {
  if (working.length === 0) {
    return <p className="text-zinc-700 dark:text-zinc-300">Ahora mismo no tiene nada a medias.</p>;
  }
  // Two exercises on the same topic: one topic, one idea for home.
  const temas = new Map<string, { homeTip: string; titles: string[] }>();
  for (const w of working) {
    const tema = temas.get(w.topic) ?? { homeTip: w.homeTip, titles: [] };
    tema.titles.push(w.title);
    temas.set(w.topic, tema);
  }
  return (
    <ul className="flex flex-col gap-4">
      {[...temas].map(([topic, { homeTip, titles }]) => (
        <li key={topic} className="flex flex-col gap-1.5">
          <p className="font-semibold">{topic}</p>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">{titles.map((t) => `«${t}»`).join(", ")}</p>
          <p className="rounded-lg bg-sky-50 p-3 text-sky-950 ring-1 ring-sky-200 dark:bg-sky-400/10 dark:text-sky-100 dark:ring-sky-400/25">
            <span className="font-semibold">Una idea para casa: </span>
            {homeTip}
          </p>
        </li>
      ))}
    </ul>
  );
}
