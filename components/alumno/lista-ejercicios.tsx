import Link from "next/link";
import type { PublicExercise } from "@/lib/types";
import { CargandoEnlace } from "@/components/ui/cargando-enlace";
import { CABECERA_ISLA, FOCO, ISLA, TITULO_ISLA } from "@/components/ui/estilos";
import { IconoCheck } from "@/components/ui/iconos";
import type { T } from "@/lib/i18n/tipos";
import { TIPOS } from "./tipos";

type Props = {
  exercises: PublicExercise[];
  solvedIds: ReadonlySet<string>;
  currentId: string | null;
  /** t() of the page, in the student's language (#272): this list renders on the server. */
  t: T;
};

/**
 * List to move between exercises, marking the solved ones and the current one.
 * On phones it is folded, so the exercise fits on the first screen; from `md`
 * up it is always open, next to the exercise.
 */
export function ListaEjercicios({ exercises, solvedIds, currentId, t }: Props) {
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
                current ? "bg-sky-50 text-sky-950" : "hover:bg-zinc-100"
              }`}
            >
              <span
                aria-hidden
                // No box around the number: the row's soft background already marks the current one.
                className={`flex size-6 shrink-0 items-center justify-center text-sm tabular-nums ${
                  solved
                    ? "text-emerald-700"
                    : current
                      ? "font-bold text-sky-800"
                      : "font-semibold text-zinc-600"
                }`}
              >
                {solved ? <IconoCheck className="size-4" /> : index + 1}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span
                  className={`text-sm leading-snug ${current ? "font-semibold text-zinc-950" : "font-medium"}`}
                >
                  {exercise.title}
                </span>
                <span className="text-xs text-zinc-600">{t(tipo.short)}</span>
              </span>
              <CargandoEnlace />
              <span className="sr-only">{solved ? t("alumno.lista.srResuelto", { n: index + 1 }) : t("alumno.lista.sr", { n: index + 1 })}</span>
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
            {t("alumno.lista.resumen", { n: solvedCount, total: exercises.length })}
            <span aria-hidden className="flex gap-1">
              {exercises.map((exercise) => (
                <span
                  key={exercise.id}
                  className={`h-1 flex-1 rounded-full ${
                    solvedIds.has(exercise.id)
                      ? "bg-emerald-500"
                      : exercise.id === currentId
                        ? "bg-sky-600"
                        : "bg-zinc-200"
                  }`}
                />
              ))}
            </span>
          </span>
          <span
            aria-hidden
            className="text-zinc-600 transition-transform group-open:rotate-180 motion-reduce:transition-none"
          >
            ▾
          </span>
        </summary>
        <nav aria-label={t("alumno.lista.titulo")} className="border-t border-zinc-200 p-2">
          {list}
        </nav>
      </details>

      <nav aria-label={t("alumno.lista.titulo")} className={`hidden md:block ${ISLA}`}>
        <div className={CABECERA_ISLA}>
          <h2 className={TITULO_ISLA}>{t("alumno.lista.titulo")}</h2>
          <span className="text-xs font-medium text-zinc-600 tabular-nums">
            {solvedCount}/{exercises.length}
            <span className="sr-only"> {t("alumno.lista.resueltos")}</span>
          </span>
        </div>
        {/* Like the Tutor: the box never scrolls, so its heading stays put. Only the list inside
            scrolls, and only when it does not fit on the screen. The whole box gets the Tutor's budget
            (screen − bar − 7.5rem), so on a short screen it is never taller than the page and never pushed up. */}
        <div className="max-h-[calc(100dvh-var(--alto-barra,0px)-10.5rem)] overflow-y-auto overscroll-contain p-2">{list}</div>
      </nav>
    </>
  );
}
