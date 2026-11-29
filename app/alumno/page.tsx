import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AnimoAlumno, BotonAnimo } from "@/components/alumno/animo";
import { AvisoPizarra } from "@/components/alumno/aviso-pizarra";
import { EjercicioActual } from "@/components/alumno/ejercicio-actual";
import { EscribeAlProfe } from "@/components/alumno/escribe-al-profe";
import { AvisoMano, BotonMano } from "@/components/alumno/mano";
import { BotonAlumnito, InvitacionAlumnito, MiAlumnito } from "@/components/alumno/mi-alumnito";
import { EsqueletoAlumno } from "@/components/alumno/esqueleto";
import { BARRA, FOCO_SOBRE_BARRA, FONDO, ISLA } from "@/components/ui/estilos";
import { fuenteCodigo, fuenteTexto } from "@/components/ui/fuentes";
import { LogoRadar } from "@/components/ui/iconos";
import { RadarIlustracion } from "@/components/ui/radar";
import { ListaEjercicios } from "@/components/alumno/lista-ejercicios";
import { BuscarEjercicio } from "@/components/alumno/buscar";
import { BotonTema } from "@/components/ui/tema";
import { ScriptTema } from "@/components/ui/tema-script";
import { TutorChat } from "@/components/alumno/tutor-chat";
import { getConversation } from "@/lib/ai/tutor-servicio";
import { getExercises, toPublic } from "@/lib/exercises";
import { getFamily } from "@/lib/familia/servidor";
import { getStudentId } from "@/lib/session";
import type { Exercise } from "@/lib/types";
import { findStudent, getSolvedExerciseIds, hasFailedAttempt, miAlumnito, pendingExplanation } from "./datos";
import { nextUnsolvedExercise, pickCurrentExercise } from "./progreso";

// Each screen has its own title: it is the first thing a screen reader says.
export const metadata: Metadata = { title: "Tus ejercicios · Radar de clase" };

export default function AlumnoPage({ searchParams }: PageProps<"/alumno">) {
  return (
    // data-theme is set by ScriptTema (or the switch) before React hydrates: suppressHydrationWarning.
    <main
      data-tema-raiz
      suppressHydrationWarning
      className={`flex flex-1 flex-col ${FONDO} ${fuenteCodigo.variable} ${fuenteTexto.className}`}
    >
      <ScriptTema />
      <Suspense fallback={<EsqueletoAlumno />}>
        <AreaAlumno searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function AreaAlumno({ searchParams }: Pick<PageProps<"/alumno">, "searchParams">) {
  const studentId = await getStudentId();
  if (!studentId) redirect("/");
  const student = await findStudent(studentId);
  if (!student) redirect("/");

  const [exercises, solvedIds, params, escribe, alumnito] = await Promise.all([
    getExercises(),
    getSolvedExerciseIds(studentId),
    searchParams,
    quienEscribe(student),
    miAlumnito(studentId),
  ]);
  const requestedId = typeof params.ejercicio === "string" ? params.ejercicio : undefined;
  const current = pickCurrentExercise(exercises, solvedIds, requestedId);
  const publicExercises = exercises.map(toPublic);
  const [conversation, hasFailed, pendingPrediction] = current
    ? await Promise.all([
        getConversation(studentId, current.id),
        hasFailedAttempt(studentId, current.id),
        current.type === "predict" ? pendingExplanation(studentId, current.id) : null,
      ])
    : [[], false, null];

  const position = current ? exercises.findIndex((exercise) => exercise.id === current.id) + 1 : 0;

  return (
    // «Mi alumnito» (#221) wraps the bar and the invitation: both open the same panel.
    <MiAlumnito inicial={alumnito.apariencia} elegido={alumnito.elegido}>
      <header className={BARRA}>
        {/* One row on every screen. On phones the progress is in the folded exercise list instead. */}
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-2 px-4 py-2.5 sm:px-6 md:gap-8 md:py-3">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            {/* On phones the alumnito takes the logo's place, so the greeting still fits. */}
            <LogoRadar className="size-7 shrink-0 max-sm:hidden" />
            {/* The name of the app only on very wide screens: the logo says it, and «Hola, …» needs the room (#221). */}
            <p className="hidden text-sm font-semibold whitespace-nowrap text-zinc-300 2xl:block">Radar de clase</p>
            <span aria-hidden className="hidden h-4 w-px bg-white/15 2xl:block" />
            <BotonAlumnito />
            <h1 className="min-w-0 truncate text-sm font-semibold">Hola, {student.name}</h1>
            {/* On phones the link goes next to the name; from md, at the end of the bar. */}
            <NoSoy name={student.name} className="md:hidden" corto />
          </div>
          <div className="flex shrink-0 items-center gap-2 md:gap-4">
            {/* #222: raise the hand and «¿Cómo te ha ido?», compact (the text only on very wide screens). On phones, in a row of their own below. */}
            <div className="flex items-center gap-2 max-sm:hidden md:gap-4">
              <BotonMano />
              <BotonAnimo />
            </div>
            <EscribeAlProfe quien={escribe.quien} aviso={escribe.aviso} />
            <BuscarEjercicio
              exercises={exercises.map(({ id, title, type }) => ({ id, title, type, solved: solvedIds.has(id) }))}
            />
            <Progreso exercises={exercises} solvedIds={solvedIds} currentId={current?.id ?? null} />
            {/* Up to 1280 px the bar is full (the projector is 1024): «No soy yo», short. */}
            <NoSoy name={student.name} className="hidden md:inline xl:hidden" corto />
            <NoSoy name={student.name} className="hidden xl:inline" />
            <BotonTema />
          </div>
        </div>
        <div className="flex items-center gap-2 px-4 pb-2.5 sm:hidden">
          <BotonMano texto />
          <BotonAnimo texto />
        </div>
        {/* Brand signature: a thin line in Air's blues. */}
        <div aria-hidden className="h-0.5 bg-linear-to-r from-sky-700 via-sky-400 to-cyan-300" />
      </header>
      <AvisoMano />
      <InvitacionAlumnito />
      <AnimoAlumno todoResuelto={exercises.length > 0 && exercises.every((e) => solvedIds.has(e.id))} />
      <AvisoPizarra />

      <div className="mx-auto w-full max-w-7xl flex-1 px-4 py-4 sm:px-6 sm:py-6">
        {exercises.length === 0 ? (
          <section className={`${ISLA} p-8 text-center`}>
            <h2 className="text-lg font-bold">Todavía no hay ejercicios</h2>
            <p className="mt-2 text-zinc-600 dark:text-zinc-400">
              Cuando el profesor los prepare, aparecerán aquí. Puedes recargar la página dentro de un rato.
            </p>
          </section>
        ) : (
          <div className="flex flex-col gap-3 sm:gap-4 md:flex-row">
            <aside className="md:w-60 md:shrink-0">
              <ListaEjercicios exercises={publicExercises} solvedIds={solvedIds} currentId={current?.id ?? null} />
            </aside>
            {/* The Tutor is a third column only when it fits; below that it goes under the exercise. */}
            <div className="flex min-w-0 flex-1 flex-col gap-3 sm:gap-4 xl:flex-row">
              <section className="min-w-0 flex-1">
                {current ? (
                  <EjercicioActual
                    exercise={toPublic(current)}
                    position={position}
                    total={exercises.length}
                    solved={solvedIds.has(current.id)}
                    nextExerciseId={nextUnsolvedExercise(exercises, solvedIds, current.id)?.id ?? null}
                    pendingPrediction={pendingPrediction}
                    solvedCount={solvedIds.size}
                  />
                ) : (
                  <div className={`${ISLA} flex flex-col items-center gap-3 p-10 text-center`}>
                    {/* The whole class on the radar, all solved: one green blip per exercise. */}
                    <RadarIlustracion
                      className="size-40"
                      blips={exercises.map((_, index) => ({
                        angulo: (360 / exercises.length) * index + 20,
                        distancia: 0.45 + (index % 3) * 0.17,
                        color: "#10b981",
                      }))}
                    />
                    <h2 className="text-xl font-bold">Has resuelto todos los ejercicios</h2>
                    <p className="max-w-md text-zinc-600 dark:text-zinc-400">
                      Puedes volver a cualquiera desde la lista para repasarlo.
                    </p>
                  </div>
                )}
              </section>
              {current && (
                <aside className="xl:sticky xl:top-4 xl:w-[22rem] xl:shrink-0 xl:self-start">
                  {/* `key`: a new conversation for each exercise. */}
                  <TutorChat
                    key={current.id}
                    exerciseId={current.id}
                    initialMessages={conversation.map(({ role, text }) => ({ role, text }))}
                    hasFailed={hasFailed}
                  />
                </aside>
              )}
            </div>
          </div>
        )}
      </div>
    </MiAlumnito>
  );
}

/**
 * Progress as one segment per exercise: green when solved, blue for the
 * current one. More telling than a bar: the student sees which ones are left.
 */
function Progreso({
  exercises,
  solvedIds,
  currentId,
}: {
  exercises: Exercise[];
  solvedIds: ReadonlySet<string>;
  currentId: string | null;
}) {
  const solved = exercises.filter((exercise) => solvedIds.has(exercise.id)).length;
  const total = exercises.length;
  return (
    <div className="hidden items-center gap-3 md:flex md:w-40 lg:w-44 xl:w-64 2xl:w-[26rem]">
      <div
        role="progressbar"
        aria-label="Ejercicios resueltos"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={solved}
        aria-valuetext={`${solved} de ${total}`}
        className="flex flex-1 gap-1"
      >
        {exercises.map((exercise) => (
          <span
            key={exercise.id}
            className={`h-1.5 flex-1 rounded-full transition-colors duration-500 motion-reduce:transition-none ${
              solvedIds.has(exercise.id)
                ? "bg-emerald-400"
                : exercise.id === currentId
                  ? "bg-sky-400"
                  : "bg-white/15"
            }`}
          />
        ))}
      </div>
      <span className="shrink-0 text-sm font-semibold tabular-nums">
        {solved}/{total}
        <span className="sr-only"> ejercicios resueltos</span>
      </span>
      <span className="hidden shrink-0 text-sm text-zinc-400 2xl:inline">
        {solved === total ? "¡Clase completada!" : total - solved === 1 ? "Te queda 1" : `Te quedan ${total - solved}`}
      </span>
    </div>
  );
}

/**
 * Who a message to the teacher goes from (#200). With a family's cookie in this same browser
 * (the computer at home), POST /api/tutorias/mensajes writes as the family: say so before the
 * student writes, so it is never a surprise.
 */
async function quienEscribe(student: { id: string; name: string }): Promise<{ quien: string; aviso?: string }> {
  const family = await getFamily();
  if (!family) return { quien: student.name };
  const child = family.studentId === student.id ? student : await findStudent(family.studentId);
  return {
    quien: `la familia de ${child?.name ?? "otro alumno"}`,
    aviso: "En este navegador también ha entrado una familia, así que el mensaje irá en su nombre. Para escribir como tú, la familia tiene que salir desde su página.",
  };
}

/**
 * Back to the home page, to enter with another name. On the dark title bar. `corto` (phones):
 * «No soy yo», since the greeting next to it already says the name and the bar is narrow.
 */
function NoSoy({ name, className, corto = false }: { name: string; className: string; corto?: boolean }) {
  return (
    <Link
      href="/"
      className={`shrink-0 rounded text-sm text-zinc-300 underline-offset-4 hover:text-white hover:underline ${FOCO_SOBRE_BARRA} ${className}`}
    >
      {corto ? "No soy yo" : `No soy ${name}`}
    </Link>
  );
}
