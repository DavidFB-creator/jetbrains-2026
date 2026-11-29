import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AvisoPizarra } from "@/components/alumno/aviso-pizarra";
import { EjercicioActual } from "@/components/alumno/ejercicio-actual";
import { OtroParecidoProvider } from "@/components/alumno/otro-parecido";
import { EscribeAlProfe } from "@/components/alumno/escribe-al-profe";
import { ManoFlotante } from "@/components/alumno/mano";
import { BotonAlumnito, InvitacionAlumnito, MiAlumnito } from "@/components/alumno/mi-alumnito";
import { EsqueletoAlumno } from "@/components/alumno/esqueleto";
import { BARRA, FOCO, FONDO, ISLA } from "@/components/ui/estilos";
import { SelectorIdioma } from "@/components/ui/selector-idioma";
import { fuenteCodigo, fuenteTexto } from "@/components/ui/fuentes";
import { RadarIlustracion } from "@/components/ui/radar";
import { ListaEjercicios } from "@/components/alumno/lista-ejercicios";
import { BuscarEjercicio } from "@/components/alumno/buscar";
import { TutorChat } from "@/components/alumno/tutor-chat";
import { getConversation } from "@/lib/ai/tutor-servicio";
import { elegirParecido } from "@/lib/clase/parecido";
import { getExercises, toPublic } from "@/lib/exercises";
import { getBanco } from "@/lib/exercises/banco";
import { getFamily } from "@/lib/familia/servidor";
import { getIdioma, getT } from "@/lib/i18n/servidor";
import type { T } from "@/lib/i18n/tipos";
import { getStudentId } from "@/lib/session";
import type { Exercise } from "@/lib/types";
import { findStudent, getSolvedExerciseIds, hasFailedAttempt, miAlumnito, pendingExplanation } from "./datos";
import { nextUnsolvedExercise, pickCurrentExercise } from "./progreso";

// Each screen has its own title: it is the first thing a screen reader says. In the student's language (#272).
export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("alumno.meta.titulo") };
}

export default function AlumnoPage({ searchParams }: PageProps<"/alumno">) {
  return (
    <main
      className={`flex flex-1 flex-col ${FONDO} ${fuenteCodigo.variable} ${fuenteTexto.className}`}
    >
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

  // The exercises (and the bank's retos) in the student's language (#272): titles, statements and hints.
  const [idioma, t] = await Promise.all([getIdioma(), getT()]);
  const [exercises, banco, solvedIds, params, escribe, alumnito] = await Promise.all([
    getExercises(idioma),
    getBanco(idioma),
    getSolvedExerciseIds(studentId),
    searchParams,
    quienEscribe(student, t),
    miAlumnito(studentId),
  ]);
  const requestedId = typeof params.ejercicio === "string" ? params.ejercicio : undefined;
  // «Otro parecido» (#262): ?reto=<id> opens a reto of the bank. Also ?ejercicio=<id of a reto>:
  // after a correct answer the page stays on the exercise with ?ejercicio (useAfterAttempt).
  // An unknown id: the class as usual.
  const retoId = typeof params.reto === "string" ? params.reto : requestedId;
  const reto = banco.find((r) => r.id === retoId) ?? null;
  const current = reto ?? pickCurrentExercise(exercises, solvedIds, requestedId);
  // The class's progress (0/8, Kodee) never counts the bank's retos.
  const solvedInClass = exercises.filter((exercise) => solvedIds.has(exercise.id)).length;
  const parecido = current ? elegirParecido(banco, current, solvedIds) : null;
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
    <MiAlumnito inicial={alumnito.apariencia} elegido={alumnito.elegido} secreto={alumnito.secreto}>
      <header className={BARRA}>
        {/* One row on every screen. On phones the progress is in the folded exercise list instead. */}
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-2 px-4 py-2.5 sm:px-6 md:gap-8 md:py-3">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            {/* The name of the app only on very wide screens: «Hola, …» needs the room (#221). No logo (#236). */}
            <p className="hidden text-sm font-semibold whitespace-nowrap text-zinc-700 2xl:block">{t("comun.app")}</p>
            <span aria-hidden className="hidden h-4 w-px bg-zinc-300 2xl:block" />
            {/* The alumnito and, the first time, its bubble under it (#290). */}
            <span className="relative flex shrink-0">
              <BotonAlumnito />
              <InvitacionAlumnito />
            </span>
            <h1 className="min-w-0 truncate text-sm font-semibold">{t("alumno.barra.hola", { nombre: student.name })}</h1>
            {/* On phones the link goes next to the name; from md, at the end of the bar. */}
            <NoSoy name={student.name} className="md:hidden" corto t={t} />
          </div>
          <div className="flex shrink-0 items-center gap-2 md:gap-4">
            <EscribeAlProfe quien={escribe.quien} aviso={escribe.aviso} />
            <BuscarEjercicio
              exercises={exercises.map(({ id, title, type }) => ({ id, title, type, solved: solvedIds.has(id) }))}
            />
            <Progreso exercises={exercises} solvedIds={solvedIds} currentId={current?.id ?? null} t={t} />
            {/* Up to 1280 px the bar is full (the projector is 1024): «No soy yo», short. */}
            <NoSoy name={student.name} className="hidden md:inline xl:hidden" corto t={t} />
            <NoSoy name={student.name} className="hidden xl:inline" t={t} />
            <SelectorIdioma className="max-sm:hidden" />
          </div>
        </div>
        <div className="flex items-center gap-2 px-4 pb-2.5 sm:hidden">
          <SelectorIdioma className="ml-auto" />
        </div>
        {/* Brand signature: a thin line in Air's blues. */}
        <div aria-hidden className="h-0.5 bg-linear-to-r from-sky-700 via-sky-400 to-cyan-300" />
      </header>
      {/* Raising the hand: a floating button of its own (#290). */}
      <ManoFlotante />
      <AvisoPizarra />

      {/* Room at the bottom for the floating hand (bottom right, #301): below xl the Tutor is the last
          thing on the page, and its «Envia» must end above the hand and its first-time bubble. */}
      <div className="mx-auto w-full max-w-7xl flex-1 px-4 pt-4 pb-40 sm:px-6 sm:pt-6 xl:pb-24">
        {exercises.length === 0 ? (
          <section className={`${ISLA} p-8 text-center`}>
            <h2 className="text-lg font-bold">{t("alumno.vacio.titulo")}</h2>
            <p className="mt-2 text-zinc-600">{t("alumno.vacio.texto")}</p>
          </section>
        ) : (
          <div className="flex flex-col gap-3 sm:gap-4 md:flex-row">
            {/* #301: in view while the student scrolls down the exercise, like the Tutor. On a phone it
                stays folded on top, as before. Taller than the screen (projector), it scrolls inside. */}
            <aside className="md:sticky md:top-4 md:max-h-[calc(100dvh-2rem)] md:w-60 md:shrink-0 md:self-start md:overflow-y-auto">
              <ListaEjercicios exercises={publicExercises} solvedIds={solvedIds} currentId={current?.id ?? null} t={t} />
            </aside>
            {/* The Tutor is a third column only when it fits; below that it goes under the exercise. */}
            <div className="flex min-w-0 flex-1 flex-col gap-3 sm:gap-4 xl:flex-row">
              <section className="min-w-0 flex-1">
                {current ? (
                  <OtroParecidoProvider retoId={parecido?.id ?? null} esReto={reto !== null}>
                    <EjercicioActual
                      exercise={toPublic(current)}
                      position={position}
                      total={exercises.length}
                      solved={solvedIds.has(current.id)}
                      // From a reto, back to the class: its first exercise left to solve.
                      nextExerciseId={
                        (reto
                          ? pickCurrentExercise(exercises, solvedIds)
                          : nextUnsolvedExercise(exercises, solvedIds, current.id)
                        )?.id ?? null
                      }
                      pendingPrediction={pendingPrediction}
                      solvedCount={solvedInClass}
                      extra={reto !== null}
                      t={t}
                    />
                  </OtroParecidoProvider>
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
                    <h2 className="text-xl font-bold">{t("alumno.todoResuelto")}</h2>
                  </div>
                )}
              </section>
              {current && (
                <aside className="xl:sticky xl:top-4 xl:w-[22rem] xl:shrink-0 xl:self-start xl:[&>*]:max-h-[min(38rem,calc(100dvh-7.5rem))]">
                  {/* The Tutor never reaches the floating hand (bottom right, #301): at most the screen
                      minus the hand's 7.5rem, so «Escriu aquí» and «Envia» stay clear of it. */}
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
  t,
}: {
  exercises: Exercise[];
  solvedIds: ReadonlySet<string>;
  currentId: string | null;
  t: T;
}) {
  const solved = exercises.filter((exercise) => solvedIds.has(exercise.id)).length;
  const total = exercises.length;
  return (
    <div className="hidden items-center gap-3 md:flex md:w-40 lg:w-44 xl:w-64 2xl:w-[26rem]">
      <div
        role="progressbar"
        aria-label={t("alumno.progreso.label")}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={solved}
        aria-valuetext={t("alumno.progreso.valor", { n: solved, total })}
        className="flex flex-1 gap-1"
      >
        {exercises.map((exercise) => (
          <span
            key={exercise.id}
            className={`h-1.5 flex-1 rounded-full transition-colors duration-500 motion-reduce:transition-none ${
              solvedIds.has(exercise.id)
                ? "bg-emerald-600"
                : exercise.id === currentId
                  ? "bg-sky-600"
                  : "bg-zinc-200"
            }`}
          />
        ))}
      </div>
      <span className="shrink-0 text-sm font-semibold tabular-nums">
        {solved}/{total}
        <span className="sr-only"> {t("alumno.progreso.sr")}</span>
      </span>
    </div>
  );
}

/**
 * Who a message to the teacher goes from (#200). With a family's cookie in this same browser
 * (the computer at home), POST /api/tutorias/mensajes writes as the family: say so before the
 * student writes, so it is never a surprise.
 */
async function quienEscribe(student: { id: string; name: string }, t: T): Promise<{ quien: string; aviso?: string }> {
  const family = await getFamily();
  if (!family) return { quien: student.name };
  const child = family.studentId === student.id ? student : await findStudent(family.studentId);
  return {
    quien: t("familia.quien", { nombre: child?.name ?? t("alumno.escribe.otroAlumno") }),
    aviso: t("alumno.escribe.avisoFamilia"),
  };
}

/**
 * Back to the home page, to enter with another name. On the dark title bar. `corto` (phones):
 * «No soy yo», since the greeting next to it already says the name and the bar is narrow.
 */
function NoSoy({ name, className, corto = false, t }: { name: string; className: string; corto?: boolean; t: T }) {
  return (
    <Link
      href="/"
      className={`shrink-0 rounded text-sm text-zinc-700 underline-offset-4 hover:text-zinc-950 hover:underline ${FOCO} ${className}`}
    >
      {corto ? t("alumno.noSoy.corto") : t("alumno.noSoy.largo", { nombre: name })}
    </Link>
  );
}
