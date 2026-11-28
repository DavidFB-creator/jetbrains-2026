import type { PublicExercise } from "@/lib/types";
import { EjercicioFix } from "./ejercicio-fix";
import { EjercicioParsons } from "./ejercicio-parsons";
import { EjercicioPredict } from "./ejercicio-predict";
import { CABECERA_ISLA, CODIGO, ETIQUETA, ISLA } from "@/components/ui/estilos";
import { IconoCheck } from "@/components/ui/iconos";
import { poseAcierto } from "./kodee-acierto";
import { TIPOS } from "./tipos";

type Props = {
  exercise: PublicExercise;
  /** Its place in the list (1-based) and how many there are. */
  position: number;
  total: number;
  /** Already solved before (the student came back to it). */
  solved: boolean;
  nextExerciseId: string | null;
  /** Predict: the wrong prediction the student has to explain to the Tutor before checking again. */
  pendingPrediction: string | null;
  /** How many exercises the student has solved, for Kodee on a correct answer (#197). */
  solvedCount?: number;
};

/** The current exercise: what kind it is, its statement and the part the student works on. */
export function EjercicioActual({ exercise, position, total, solved, nextExerciseId, pendingPrediction, solvedCount = 0 }: Props) {
  const tipo = TIPOS[exercise.type];
  const kodeeAcierto = poseAcierto({ solvedBefore: solvedCount, total, alreadySolved: solved, othersLeft: nextExerciseId !== null });
  // Coming back to a solved exercise: say so, next to its kind (the list only shows a tick).
  const resuelto = solved && (
    <p className={`${ETIQUETA} bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200 dark:bg-emerald-400/10 dark:text-emerald-300 dark:ring-emerald-400/30`}>
      <IconoCheck className="size-3.5" />
      Ya lo resolviste
    </p>
  );
  return (
    // The stripe on top has the colour of the kind of exercise.
    <article className={`${ISLA} border-t-[3px] ${tipo.franja}`}>
      {/* From sm: a header row with the kind of exercise. On phones it goes inside, to save a row. */}
      <div className={`${CABECERA_ISLA} max-sm:hidden`}>
        <p className={`${ETIQUETA} ${tipo.chip}`}>
          <tipo.Icon className="size-3.5" />
          {tipo.label}
        </p>
        {resuelto}
      </div>
      <div className="flex flex-col gap-3 p-4 sm:gap-5 sm:p-6">
        <div className="flex items-center justify-between gap-2 sm:hidden">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className={`${ETIQUETA} ${tipo.chip}`}>
              <tipo.Icon className="size-3.5" />
              {tipo.label}
            </p>
            {resuelto}
          </div>
          <p className={`${CODIGO} text-sm font-semibold tabular-nums`}>
            <span className="sr-only">Ejercicio {position} de {total}</span>
            <span aria-hidden>{String(position).padStart(2, "0")}</span>
            <span aria-hidden className="text-zinc-600 dark:text-zinc-400">
              /{String(total).padStart(2, "0")}
            </span>
          </p>
        </div>
        <header className="flex items-start gap-4">
          {/* The number, big and in the code font: where you are in the class at a glance (from sm). */}
          <p className={`${CODIGO} shrink-0 pt-0.5 leading-none tabular-nums max-sm:hidden`}>
            <span className="sr-only">Ejercicio {position} de {total}</span>
            <span aria-hidden className={`text-4xl font-semibold tracking-tight sm:text-5xl ${tipo.numero}`}>
              {String(position).padStart(2, "0")}
            </span>
            <span aria-hidden className="block pt-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
              de {String(total).padStart(2, "0")}
            </span>
          </p>
          <div className="flex min-w-0 flex-col gap-1.5">
            <h2 className="text-2xl font-bold tracking-tight text-balance">{exercise.title}</h2>
            <p className="text-zinc-700 dark:text-zinc-300">{exercise.statement}</p>
          </div>
        </header>
        {/* `key` resets the exercise state when the student moves to another one. */}
        {exercise.type === "fix" && (
          <EjercicioFix key={exercise.id} exercise={exercise} nextExerciseId={nextExerciseId} kodeeAcierto={kodeeAcierto} />
        )}
        {exercise.type === "predict" && (
          <EjercicioPredict
            key={exercise.id}
            exercise={exercise}
            nextExerciseId={nextExerciseId}
            pendingPrediction={pendingPrediction}
            kodeeAcierto={kodeeAcierto}
          />
        )}
        {exercise.type === "parsons" && (
          <EjercicioParsons key={exercise.id} exercise={exercise} nextExerciseId={nextExerciseId} kodeeAcierto={kodeeAcierto} />
        )}
      </div>
    </article>
  );
}
