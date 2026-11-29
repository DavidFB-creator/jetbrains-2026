// «Diario de clase» in /familia (#216): what the class learnt, as the teacher sent it (the day's
// whiteboard and one sentence). The same for every family: it never names any student.
import { fechaDiario } from "@/lib/diario/diario";
import type { EntradaDiario } from "@/lib/diario/servidor";

export function DiarioDeClase({ entradas, timeZone }: { entradas: readonly EntradaDiario[]; timeZone?: string }) {
  if (entradas.length === 0) {
    return (
      <p className="text-zinc-700 dark:text-zinc-300">
        Todavía no hay nada en el diario. Cuando el profe cuente lo que habéis aprendido en clase, saldrá aquí.
      </p>
    );
  }
  return (
    <ol className="flex flex-col gap-5">
      {entradas.map((e) => {
        const dia = fechaDiario(new Date(e.createdAt), timeZone);
        return (
          <li key={e.id}>
            <figure className="flex flex-col gap-2">
              {/* The image is only served with the family's cookie (api/familia/diario/[id]/imagen). */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/familia/diario/${e.id}/imagen`}
                alt={`Pizarra de la clase del ${dia}`}
                width={1600}
                height={900}
                loading="lazy"
                className="h-auto w-full rounded-lg bg-white ring-1 ring-zinc-300 dark:ring-white/10"
              />
              <figcaption>
                <p className="text-lg font-semibold break-words">{e.text}</p>
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  <time dateTime={e.createdAt}>{dia}</time>
                </p>
              </figcaption>
            </figure>
          </li>
        );
      })}
    </ol>
  );
}
