// «Diario de clase» in /familia (#216): what the class learnt, as the teacher sent it (the day's
// whiteboard and one sentence). The same for every family: it never names any student.
import { textoEntrada } from "@/lib/diario/demo";
import { TextoConCodigo } from "@/components/ui/texto-con-codigo";
import type { EntradaDiario } from "@/lib/diario/servidor";
import type { Idioma } from "@/lib/i18n/idiomas";
import type { T } from "@/lib/i18n/tipos";
import { LOCALE } from "./tutorias";

/** «28 de noviembre», «28 de novembre», «28 November» (#272). */
const fechaDiario = (date: Date, idioma: Idioma, timeZone?: string) =>
  date.toLocaleDateString(LOCALE[idioma], { day: "numeric", month: "long", timeZone });

export function DiarioDeClase({
  entradas,
  timeZone,
  t,
  idioma,
}: {
  entradas: readonly EntradaDiario[];
  timeZone?: string;
  t: T;
  idioma: Idioma;
}) {
  if (entradas.length === 0) return <p className="text-zinc-700">{t("familia.diario.vacio")}</p>;
  return (
    <ol className="flex flex-col gap-5">
      {entradas.map((e) => {
        const dia = fechaDiario(new Date(e.createdAt), idioma, timeZone);
        return (
          <li key={e.id}>
            <figure className="flex flex-col gap-2">
              {/* The image is only served with the family's cookie (api/familia/diario/[id]/imagen). */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/familia/diario/${e.id}/imagen`}
                alt={t("familia.diario.alt", { dia })}
                width={1600}
                height={900}
                loading="lazy"
                className="h-auto w-full rounded-lg bg-white ring-1 ring-zinc-300"
              />
              <figcaption>
                {/* The teacher's own sentence, in the language they wrote it in; the demo's, in the family's (#357). */}
                <p className="text-lg font-semibold break-words">
                  <TextoConCodigo>{textoEntrada(e.text, t)}</TextoConCodigo>
                </p>
                <p className="text-sm text-zinc-600">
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
