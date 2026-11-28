import type { ExerciseType, PublicExercise } from "@/lib/types";

const TYPE_LABEL: Record<ExerciseType, string> = {
  fix: "Arregla el bug",
  predict: "Predice la salida",
  parsons: "Ordena las líneas",
};

/** The current exercise: statement and code. Checking answers comes with each exercise type. */
export function EjercicioActual({ exercise }: { exercise: PublicExercise }) {
  const code = exercise.type === "parsons" ? exercise.lines.join("\n") : exercise.code;
  return (
    <article className="flex flex-col gap-4">
      <header className="flex flex-col gap-1">
        <p className="text-sm font-medium text-indigo-600 dark:text-indigo-400">{TYPE_LABEL[exercise.type]}</p>
        <h2 className="text-2xl font-semibold tracking-tight">{exercise.title}</h2>
      </header>
      <p className="text-zinc-700 dark:text-zinc-300">{exercise.statement}</p>
      <pre className="overflow-x-auto rounded-lg bg-zinc-100 p-4 font-mono text-sm dark:bg-zinc-900">
        <code>{code}</code>
      </pre>
    </article>
  );
}
