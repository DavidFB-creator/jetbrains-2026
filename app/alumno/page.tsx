import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { EjercicioActual } from "@/components/alumno/ejercicio-actual";
import { FOCO } from "@/components/alumno/estilos";
import { ListaEjercicios } from "@/components/alumno/lista-ejercicios";
import { TutorChat } from "@/components/alumno/tutor-chat";
import { getConversation } from "@/lib/ai/tutor-servicio";
import { getExercises, toPublic } from "@/lib/exercises";
import { getStudentId } from "@/lib/session";
import { findStudent, getSolvedExerciseIds, hasFailedAttempt, pendingExplanation } from "./datos";
import { nextUnsolvedExercise, pickCurrentExercise } from "./progreso";

// Each screen has its own title: it is the first thing a screen reader says.
export const metadata: Metadata = { title: "Tus ejercicios · Radar de clase" };

export default function AlumnoPage({ searchParams }: PageProps<"/alumno">) {
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 md:gap-8 md:py-10">
      <Suspense fallback={<p className="text-zinc-500">Cargando tus ejercicios…</p>}>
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

  const [exercises, solvedIds, params] = await Promise.all([
    getExercises(),
    getSolvedExerciseIds(studentId),
    searchParams,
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

  return (
    <>
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Hola, {student.name}</h1>
        <Link
          href="/"
          className={`rounded text-sm text-zinc-600 underline-offset-4 hover:underline dark:text-zinc-400 ${FOCO}`}
        >
          No soy {student.name}
        </Link>
      </header>

      {exercises.length === 0 ? (
        <section className="rounded-lg border border-dashed border-zinc-300 p-8 text-center dark:border-zinc-700">
          <h2 className="text-lg font-medium">Todavía no hay ejercicios</h2>
          <p className="mt-2 text-zinc-600 dark:text-zinc-400">
            Cuando el profesor los prepare, aparecerán aquí. Puedes recargar la página dentro de un rato.
          </p>
        </section>
      ) : (
        <div className="flex flex-col gap-4 md:flex-row md:gap-8">
          <aside className="md:w-56 md:shrink-0">
            <ListaEjercicios exercises={publicExercises} solvedIds={solvedIds} currentId={current?.id ?? null} />
          </aside>
          {/* The Tutor is a third column only when it fits; below that it goes under the exercise. */}
          <div className="flex min-w-0 flex-1 flex-col gap-8 xl:flex-row">
          <section className="min-w-0 flex-1">
            {current ? (
              <EjercicioActual
                exercise={toPublic(current)}
                nextExerciseId={nextUnsolvedExercise(exercises, solvedIds, current.id)?.id ?? null}
                pendingPrediction={pendingPrediction}
              />
            ) : (
              <div className="rounded-lg bg-emerald-50 p-8 text-center dark:bg-emerald-950">
                <h2 className="text-lg font-medium">¡Has resuelto todos los ejercicios!</h2>
                <p className="mt-2 text-zinc-600 dark:text-zinc-400">
                  Puedes volver a cualquiera desde la lista para repasarlo.
                </p>
              </div>
            )}
          </section>
          {current && (
            <aside className="xl:w-80 xl:shrink-0">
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
    </>
  );
}
