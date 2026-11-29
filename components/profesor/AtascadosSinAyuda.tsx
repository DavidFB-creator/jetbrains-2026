"use client";

import { TextoConCodigo } from "@/components/ui/texto-con-codigo";
import type { StuckWithoutHelp } from "@/lib/clase/atascados";
import type { MapStudent } from "@/lib/clase/mapa";
import { ConAlumnito, Vacio, type AparienciaDe } from "./Alumno";
import { Anuncio, useAnuncio } from "./Anuncio";
import { countChange } from "./anuncios";
import { Cuenta, Seccion } from "./Seccion";
import { usePolling } from "./use-polling";
import { useT } from "@/lib/i18n/cliente";
import type { T } from "@/lib/i18n/tipos";

/** «3.er fallo hace 7 min.», measured against the moment the data arrived. */
function since(iso: string, now: Date, t: T): string {
  const minutes = Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return t("profesor.atascados.falloMenos");
  if (minutes < 60) return t("profesor.atascados.falloMin", { min: minutes });
  const hours = Math.floor(minutes / 60);
  return t("profesor.atascados.falloHoras", { h: hours, min: minutes % 60 });
}

/**
 * «Atascados sin pedir ayuda» (#108): 3 failures in the same exercise, not
 * solved, and no message to the Tutor in it (#122). Refreshed every 3 s like the map.
 */
export function AtascadosSinAyuda({
  onOpen,
  nameOf,
  aparienciaDe,
}: {
  onOpen: (student: MapStudent) => void;
  nameOf: (student: MapStudent) => string;
  /** Each student's alumnito, shown before the name (#258). */
  aparienciaDe: AparienciaDe;
}) {
  const t = useT();
  const status = usePolling<{ students: StuckWithoutHelp[] }>("/api/clase/atascados");
  const list = status.kind === "ready" ? status.data.students : null;
  const now = status.kind === "ready" ? status.updatedAt : null;
  const news = useAnuncio(status.kind === "ready" ? status.data : null, (a, b) =>
    countChange(t("profesor.secciones.atascados"), a.students.length, b.students.length, t),
  );

  return (
    <Seccion
      id="atascados-titulo"
      titulo={<>{t("profesor.secciones.atascados")} {list && <Cuenta n={list.length} />}</>}
      ayuda={t("profesor.atascados.ayuda")}
    >
      <Anuncio text={news} />
      {!list || !now ? (
        <p className="text-lg text-zinc-700" role="status">
          {status.kind === "loading" && status.failed
            ? t("profesor.comun.sinServidor")
            : t("profesor.atascados.cargando")}
        </p>
      ) : list.length === 0 ? (
        <Vacio pose="contento">{t("profesor.atascados.vacio")}</Vacio>
      ) : (
        // In half the width (#241): the name on top, one line per exercise below.
        <ul className="flex flex-col gap-3">
          {list.map(({ student, exercises }) => (
            <li key={student.id}>
              <ConAlumnito apariencia={aparienciaDe(student.id)}>
              <button
                type="button"
                onClick={() => onOpen(student)}
                title={t("profesor.mapa.verFicha", { nombre: nameOf(student) })}
                className="max-w-full truncate rounded-md px-2 py-0.5 text-left text-lg font-semibold text-zinc-950 underline decoration-zinc-400 decoration-2 underline-offset-4 hover:bg-sky-50 hover:decoration-sky-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700"
              >
                {nameOf(student)}
              </button>
              </ConAlumnito>
              {/* #287: readable sentences, not data joined with «·». #302: the exercise in bold on its own
                  line, and the explanation under it: «L'escala de blocs:» / «3r intent fallit fa 14 min. …» */}
              <ul className="flex flex-col gap-2 px-2 text-base text-zinc-800">
                {exercises.map((e) => (
                  <li key={e.exerciseId}>
                    <span className="block font-semibold text-zinc-950">{e.title}:</span>
                    {since(e.stuckSince, now, t)}
                    {e.diagnosis && (
                      <>
                        {" "}
                        <span className="text-zinc-700">
                          <TextoConCodigo>{t("profesor.atascados.ultimoDiagnostico", { diagnostico: e.diagnosis })}</TextoConCodigo>
                        </span>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </Seccion>
  );
}
