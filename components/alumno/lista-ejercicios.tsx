import Link from "next/link";
import type { PublicExercise } from "@/lib/types";

type Props = {
  exercises: PublicExercise[];
  solvedIds: ReadonlySet<string>;
  currentId: string | null;
};

/**
 * List to move between exercises, marking the solved ones and the current one.
 * On phones it is folded, so the exercise fits on the first screen; from `md`
 * up it is always open, next to the exercise.
 */
export function ListaEjercicios({ exercises, solvedIds, currentId }: Props) {
  // Count only exercises that still exist: attempts may refer to removed ones.
  const solvedCount = exercises.filter((exercise) => solvedIds.has(exercise.id)).length;
  const title = `Ejercicios · ${solvedCount} de ${exercises.length} resueltos`;

  const list = (
    <ol className="flex flex-col gap-1">
      {exercises.map((exercise, index) => {
        const current = exercise.id === currentId;
        const solved = solvedIds.has(exercise.id);
        return (
          <li key={exercise.id}>
            <Link
              href={`/alumno?ejercicio=${encodeURIComponent(exercise.id)}`}
              aria-current={current ? "page" : undefined}
              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800 ${
                current ? "bg-indigo-50 font-medium text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300" : ""
              }`}
            >
              <span className="w-5 shrink-0 text-zinc-400 tabular-nums">{index + 1}.</span>
              <span className="flex-1">{exercise.title}</span>
              {solved && (
                <span className="text-emerald-600 dark:text-emerald-400" aria-label="Resuelto" title="Resuelto">
                  ✓
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ol>
  );

  return (
    <>
      {/* Phones. `key`: it folds again after choosing an exercise. */}
      <details key={currentId ?? ""} className="rounded-lg border border-zinc-200 md:hidden dark:border-zinc-800">
        <summary className="cursor-pointer px-3 py-3 text-sm font-medium text-zinc-600 select-none dark:text-zinc-300">
          {title}
        </summary>
        <nav aria-label="Ejercicios" className="px-1 pb-2">
          {list}
        </nav>
      </details>

      <nav aria-label="Ejercicios" className="hidden flex-col gap-2 md:flex">
        <h2 className="text-sm font-medium text-zinc-500 dark:text-zinc-400">{title}</h2>
        {list}
      </nav>
    </>
  );
}
