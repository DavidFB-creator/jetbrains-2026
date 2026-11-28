import Link from "next/link";
import type { PublicExercise } from "@/lib/types";
import { CargandoEnlace } from "@/components/ui/cargando-enlace";
import { CABECERA_ISLA, FOCO, ISLA, TITULO_ISLA } from "@/components/ui/estilos";
import { IconoCheck } from "@/components/ui/iconos";
import { TIPOS } from "./tipos";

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

  const list = (
    <ol className="flex flex-col gap-0.5">
      {exercises.map((exercise, index) => {
        const current = exercise.id === currentId;
        const solved = solvedIds.has(exercise.id);
        const tipo = TIPOS[exercise.type];
        return (
          <li key={exercise.id}>
            <Link
              href={`/alumno?ejercicio=${encodeURIComponent(exercise.id)}`}
              aria-current={current ? "page" : undefined}
              className={`flex items-center gap-3 rounded-lg px-2 py-1.5 transition-colors ${FOCO} ${
                current ? "bg-sky-50 dark:bg-sky-400/10" : "hover:bg-zinc-100 dark:hover:bg-white/[0.05]"
              }`}
            >
              <span
                aria-hidden
                className={`flex size-6 shrink-0 items-center justify-center rounded-md text-xs font-semibold tabular-nums ${
                  solved
                    ? "bg-emerald-600 text-white dark:bg-emerald-500 dark:text-zinc-950"
                    : current
                      ? "bg-sky-700 text-white"
                      : "border border-zinc-300 text-zinc-700 dark:border-white/15 dark:text-zinc-300"
                }`}
              >
                {solved ? <IconoCheck className="size-3.5" /> : index + 1}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span
                  className={`text-sm leading-snug ${current ? "font-semibold text-zinc-950 dark:text-white" : "font-medium"}`}
                >
                  {exercise.title}
                </span>
                <span className="text-xs text-zinc-600 dark:text-zinc-400">{tipo.short}</span>
              </span>
              <CargandoEnlace />
              <span className="sr-only">{`(ejercicio ${index + 1}${solved ? ", resuelto" : ""})`}</span>
            </Link>
          </li>
        );
      })}
    </ol>
  );

  return (
    <>
      {/* Phones. `key`: it folds again after choosing an exercise. */}
      <details key={currentId ?? ""} className={`group md:hidden ${ISLA}`}>
        <summary
          className={`flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold select-none [&::-webkit-details-marker]:hidden ${FOCO}`}
        >
          {/* On phones the title bar has no room for the progress: it lives here, as one segment per exercise. */}
          <span className="flex min-w-0 flex-1 flex-col gap-1.5">
            {`Ejercicios · ${solvedCount} de ${exercises.length} resueltos`}
            <span aria-hidden className="flex gap-1">
              {exercises.map((exercise) => (
                <span
                  key={exercise.id}
                  className={`h-1 flex-1 rounded-full ${
                    solvedIds.has(exercise.id)
                      ? "bg-emerald-500"
                      : exercise.id === currentId
                        ? "bg-sky-600 dark:bg-sky-400"
                        : "bg-zinc-200 dark:bg-white/10"
                  }`}
                />
              ))}
            </span>
          </span>
          <span
            aria-hidden
            className="text-zinc-600 transition-transform group-open:rotate-180 motion-reduce:transition-none dark:text-zinc-400"
          >
            ▾
          </span>
        </summary>
        <nav aria-label="Ejercicios" className="border-t border-zinc-200 p-2 dark:border-white/[0.07]">
          {list}
        </nav>
      </details>

      <nav aria-label="Ejercicios" className={`hidden md:block ${ISLA}`}>
        <div className={CABECERA_ISLA}>
          <h2 className={TITULO_ISLA}>Ejercicios</h2>
          <span className="text-xs font-medium text-zinc-600 tabular-nums dark:text-zinc-400">
            {solvedCount}/{exercises.length}
            <span className="sr-only"> resueltos</span>
          </span>
        </div>
        <div className="p-2">{list}</div>
      </nav>
    </>
  );
}
