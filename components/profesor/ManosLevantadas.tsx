"use client";

import { useEffect, useRef, useState } from "react";
import { Alumnito } from "@/components/ui/alumnito";
import { BOTON_PRIMARIO, BOTON_SECUNDARIO } from "@/components/ui/estilos";
import { pickRaisedHand } from "@/lib/clase/manos";
import { ConAlumnito, Vacio, type AparienciaDe } from "./Alumno";
import { Boton } from "./Boton";
import { formatClock } from "./LoHeExplicado";
import { useProjectorMode } from "./modo-proyector";
import { Cuenta, Seccion } from "./Seccion";
import { noteSession } from "./sesion";
import { usePolling } from "./use-polling";
import { useIdioma } from "@/lib/i18n/cliente";

export const HANDS_HEADING_ID = "manos-titulo";

type Hand = { studentId: string; name: string; since: string };

const prefersReducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * «Manos levantadas» (#219): who raised their hand, in order of arrival, with «Bajar». «Sacar a
 * alguien» picks only among them, never among the whole class. With projector mode on, the list
 * is not shown (only how many): just the chosen name, big, which the teacher says aloud anyway.
 */
export function ManosLevantadas({ aparienciaDe }: { aparienciaDe: AparienciaDe }) {
  const { idioma, t } = useIdioma();
  const status = usePolling<{ hands: Hand[] }>("/api/clase/manos");
  const projector = useProjectorMode();
  const hands = status.kind === "ready" ? status.data.hands : null;
  const [picked, setPicked] = useState<{ studentId: string; name: string; final: boolean } | null>(null);
  const [news, setNews] = useState("");
  // «Ha sortit Elena Rubio»: the card already shows it, so only screen readers hear it (#313).
  const [newsOnlyRead, setNewsOnlyRead] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  useEffect(() => () => clearInterval(timer.current), []);

  function pick() {
    clearInterval(timer.current);
    const result = pickRaisedHand(hands ?? []);
    if (!result.ok) {
      setPicked(null);
      setNews(t("profesor.manos.nadie"));
      setNewsOnlyRead(false);
      return;
    }
    const chosen = result.hand;
    const land = () => {
      setPicked({ studentId: chosen.studentId, name: chosen.name, final: true });
      setNews(t("profesor.manos.haSalido", { nombre: chosen.name }));
      setNewsOnlyRead(true);
    };
    const all = hands ?? [];
    // A short shuffle through the raised hands (about 1 s), none with «reduce motion» or one hand.
    if (prefersReducedMotion() || all.length < 2) return land();
    setNews("");
    let step = 0;
    timer.current = setInterval(() => {
      step++;
      if (step >= 10) {
        clearInterval(timer.current);
        land();
      } else {
        const hand = all[step % all.length];
        setPicked({ studentId: hand.studentId, name: hand.name, final: false });
      }
    }, 100);
  }

  async function lower(url: string, done: string) {
    try {
      const res = await fetch(url, { method: "POST" });
      noteSession(res);
      if (!res.ok) throw new Error();
      setNews(done);
      setNewsOnlyRead(false);
    } catch {
      setNews(t("profesor.manos.bajarFallo"));
      setNewsOnlyRead(false);
    }
    status.refresh();
  }

  const count = hands?.length ?? 0;
  const pickedLook = picked ? aparienciaDe(picked.studentId) : undefined;
  return (
    <Seccion
      id={HANDS_HEADING_ID}
      titulo={<>{t("profesor.secciones.manos")} {hands && <Cuenta n={count} />}</>}
      acciones={
        <>
          <Boton type="button" onClick={pick} className={`${BOTON_PRIMARIO} px-3 py-1.5 text-base`}>
            {t("profesor.manos.sacar")}
          </Boton>
          {!projector && count > 1 && (
            <Boton type="button" onClick={() => lower("/api/clase/manos/bajar-todas", t("profesor.manos.bajadas"))} className={`${BOTON_SECUNDARIO} px-3 py-1.5 text-base`}>
              {t("profesor.manos.bajarTodas")}
            </Boton>
          )}
        </>
      }
    >
      <span role="status" className={newsOnlyRead ? "sr-only" : "text-base text-zinc-700 empty:hidden"}>
        {news}
      </span>

      {picked && (
        // With the alumnito of whoever comes out (#258), big when projecting: the class sees who it is,
        // which the name already says (the teacher says it aloud anyway).
        <p
          aria-hidden={!picked.final}
          className={`flex flex-col items-center gap-2 rounded-xl bg-sky-50 p-4 text-center font-bold tracking-tight text-sky-950 sm:flex-row sm:justify-center sm:gap-4 ${projector ? "text-6xl" : "text-4xl"} ${picked.final ? "" : "opacity-60"}`}
        >
          {pickedLook && <Alumnito apariencia={pickedLook} size={projector ? "lg" : "md"} />}
          {picked.name}
        </p>
      )}

      {!hands ? (
        <p className="text-lg text-zinc-700">
          {status.kind === "loading" && status.failed ? t("profesor.comun.sinServidor") : t("profesor.manos.cargando")}
        </p>
      ) : count === 0 ? (
        <Vacio pose="sentado">{t("profesor.manos.nadie")}</Vacio>
      ) : projector ? null : (
        <ol className="flex flex-col gap-2">
          {hands.map((h) => (
            <li key={h.studentId} className="flex items-center justify-between gap-3 rounded-lg bg-zinc-50 px-3 py-2">
              <ConAlumnito apariencia={aparienciaDe(h.studentId)}>
                <span className="text-lg">
                  <span className="font-semibold">{h.name}</span>{" "}
                  <span className="text-base text-zinc-600 tabular-nums">· {formatClock(h.since, idioma)}</span>
                </span>
              </ConAlumnito>
              <Boton
                type="button"
                onClick={() => lower(`/api/clase/manos/${h.studentId}/bajar`, t("profesor.manos.bajada", { nombre: h.name }))}
                className={`${BOTON_SECUNDARIO} px-3 py-1 text-base`}
                aria-label={t("profesor.manos.bajarDe", { nombre: h.name })}
              >
                {t("profesor.manos.bajar")}
              </Boton>
            </li>
          ))}
        </ol>
      )}
    </Seccion>
  );
}
