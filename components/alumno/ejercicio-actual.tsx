import type { ExerciseType, PublicExercise } from "@/lib/types";
import { EjercicioFix } from "./ejercicio-fix";

const TYPE_LABEL: Record<ExerciseType, string> = {
  fix: "Arregla el bug",
  predict: "Predice la salida",
  parsons: "Ordena las líneas",
};

type Props = {
  exercise: PublicExercise;
  nextExerciseId: string | null;
};

/** The current exercise: header, statement and the part the student works on. */
export function EjercicioActual({ exercise, nextExerciseId }: Props) {
  return (
    <article className="flex flex-col gap-4">
      <header className="flex flex-col gap-1">
        <p className="text-sm font-medium text-indigo-600 dark:text-indigo-400">{TYPE_LABEL[exercise.type]}</p>
        <h2 className="text-2xl font-semibold tracking-tight">{exercise.title}</h2>
      </header>
      <p className="text-zinc-700 dark:text-zinc-300">{exercise.statement}</p>
      {exercise.type === "fix" ? (
        <EjercicioFix key={exercise.id} exercise={exercise} nextExerciseId={nextExerciseId} />
      ) : (
        // predict and parsons get their own interaction in T15.
        <pre className="overflow-x-auto rounded-lg bg-zinc-100 p-4 font-mono text-sm dark:bg-zinc-900">
          <code>{exercise.type === "parsons" ? exercise.lines.join("\n") : exercise.code}</code>
        </pre>
      )}
    </article>
  );
}
