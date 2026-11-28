import type { ExerciseType, PublicExercise } from "@/lib/types";
import { EjercicioFix } from "./ejercicio-fix";
import { EjercicioParsons } from "./ejercicio-parsons";
import { EjercicioPredict } from "./ejercicio-predict";

const TYPE_LABEL: Record<ExerciseType, string> = {
  fix: "Arregla el bug",
  predict: "Predice la salida",
  parsons: "Ordena las líneas",
};

type Props = {
  exercise: PublicExercise;
  nextExerciseId: string | null;
  /** Predict: the wrong prediction the student has to explain to the Tutor before checking again. */
  pendingPrediction: string | null;
};

/** The current exercise: header, statement and the part the student works on. */
export function EjercicioActual({ exercise, nextExerciseId, pendingPrediction }: Props) {
  return (
    <article className="flex flex-col gap-4">
      <header className="flex flex-col gap-1">
        <p className="text-sm font-medium text-indigo-600 dark:text-indigo-400">{TYPE_LABEL[exercise.type]}</p>
        <h2 className="text-2xl font-semibold tracking-tight">{exercise.title}</h2>
      </header>
      <p className="text-zinc-700 dark:text-zinc-300">{exercise.statement}</p>
      {/* `key` resets the exercise state when the student moves to another one. */}
      {exercise.type === "fix" && <EjercicioFix key={exercise.id} exercise={exercise} nextExerciseId={nextExerciseId} />}
      {exercise.type === "predict" && (
        <EjercicioPredict
          key={exercise.id}
          exercise={exercise}
          nextExerciseId={nextExerciseId}
          pendingPrediction={pendingPrediction}
        />
      )}
      {exercise.type === "parsons" && (
        <EjercicioParsons key={exercise.id} exercise={exercise} nextExerciseId={nextExerciseId} />
      )}
    </article>
  );
}
