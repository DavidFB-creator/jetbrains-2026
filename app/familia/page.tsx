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
import { SelectorIdioma } from "@/components/ui/selector-idioma";
import { fuenteCodigo, fuenteTexto } from "@/components/ui/fuentes";
import { listarEntradas } from "@/lib/diario/servidor";
import { getFamily, getFamilySummary } from "@/lib/familia/servidor";
import type { FamilySummary } from "@/lib/familia/resumen";
import { getIdioma, getT } from "@/lib/i18n/servidor";
import type { T } from "@/lib/i18n/tipos";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("familia.meta.titulo") };
}

// What a family sees (#200), on top of GET /api/familia/resumen (lib/familia, #198): only the
// good and the general. What the child has understood, what they are working on with an idea
// for home, and a way to write to the teacher in office hours. Never the diagnosis, the
// solution, the code or anything about other students; no points, averages or rankings.
// In the language of the cookie (#272), the exercises' texts too.
export default function FamiliaPage() {
  return (
    <main
      className={`flex flex-1 flex-col ${FONDO} ${fuenteCodigo.variable} ${fuenteTexto.className}`}
    >
      <Suspense fallback={null}>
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
  const [idioma, t] = await Promise.all([getIdioma(), getT()]);
  const [summary, diario] = await Promise.all([getFamilySummary(family.studentId, new Date(), idioma), listarEntradas()]);
  if (!summary) redirect("/familia/entrar");
  const nombre = summary.student.name;
  const timeZone = summary.officeHours.timeZone;

  return (
    <>
      <header className={BARRA}>
        <div className="mx-auto flex w-full max-w-3xl items-center gap-2 px-4 py-2.5 sm:gap-3 sm:px-6">
          <p className="hidden text-sm font-semibold whitespace-nowrap text-zinc-700 sm:block">{t("comun.app")}</p>
          <span aria-hidden className="hidden h-4 w-px bg-zinc-300 sm:block" />
          <p className="min-w-0 flex-1 truncate text-sm font-semibold">{t("familia.barra", { nombre })}</p>
          <SelectorIdioma />
          <BotonSalirFamilia />
        </div>
        <div aria-hidden className="h-0.5 bg-linear-to-r from-sky-700 via-sky-400 to-cyan-300" />
      </header>

      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-balance">{t("familia.hola", { nombre })}</h1>
          <p className="mt-2 text-zinc-700">
            {summary.lastActivity
              ? t("familia.ultimoDia", { nombre, dia: ultimoDia(summary.lastActivity, new Date(), t, idioma, timeZone) })
              : t("familia.sinEmpezar", { nombre })}
          </p>
        </div>

        <Seccion
          id="diario"
          titulo={t("familia.secciones.diario")}
          icono={<IconoDiario className="size-5" />}
          color="border-t-amber-500"
          tesela="bg-amber-100 text-amber-800 ring-amber-200"
        >
          <DiarioDeClase entradas={diario} timeZone={timeZone} t={t} idioma={idioma} />
        </Seccion>

        <Seccion
          id="entendido"
          titulo={t("familia.secciones.entendido")}
          icono={<IconoBombilla className="size-5" />}
          color="border-t-emerald-500"
          tesela="bg-emerald-100 text-emerald-800 ring-emerald-200"
        >
          <Entendido solved={summary.solved} t={t} />
        </Seccion>

        <Seccion
          id="trabajando"
          titulo={t("familia.secciones.trabajando")}
          icono={<IconoBrote className="size-5" />}
          color="border-t-sky-500"
          tesela="bg-sky-100 text-sky-800 ring-sky-200"
        >
          <Trabajando working={summary.working} t={t} />
        </Seccion>

        <Seccion
          id="escribir"
          titulo={t("familia.secciones.escribir")}
          icono={<IconoSobre className="size-5" />}
          color="border-t-violet-500"
          tesela="bg-violet-100 text-violet-800 ring-violet-200"
        >
          <EscribirAlProfe quien={t("familia.quien", { nombre })} />
        </Seccion>

        <p className="text-sm text-zinc-600">{t("familia.soloSuyo", { nombre })}</p>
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

function Entendido({ solved, t }: { solved: FamilySummary["solved"]; t: T }) {
  if (solved.length === 0) return <p className="text-zinc-700">{t("familia.entendidoVacio")}</p>;
  return (
    <ul className="flex flex-col gap-3">
      {solved.map((s) => (
        <li key={s.exerciseId} className="flex gap-3">
          <span aria-hidden className="mt-2 size-2 shrink-0 rounded-full bg-emerald-500" />
          <div>
            <p>{s.understood}</p>
            <p className="text-sm text-zinc-600">{t("familia.enEjercicio", { titulo: s.title })}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Trabajando({ working, t }: { working: FamilySummary["working"]; t: T }) {
  if (working.length === 0) return <p className="text-zinc-700">{t("familia.trabajandoVacio")}</p>;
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
          <p className="text-sm text-zinc-600">{titles.map((title) => t("familia.entreComillas", { titulo: title })).join(", ")}</p>
          <p className="rounded-lg bg-sky-50 p-3 text-sky-950 ring-1 ring-sky-200">
            <span className="font-semibold">{t("familia.ideaCasa")} </span>
            {homeTip}
          </p>
        </li>
      ))}
    </ul>
  );
}
