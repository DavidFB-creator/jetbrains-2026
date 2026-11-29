"use client";

import { useEffect, useRef, useState } from "react";
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, ISLA } from "@/components/ui/estilos";
import { pickRaisedHand } from "@/lib/clase/manos";
import { Boton } from "./Boton";
import { formatClock } from "./LoHeExplicado";
import { useProjectorMode } from "./modo-proyector";
import { noteSession } from "./sesion";
import { usePolling } from "./use-polling";

export const HANDS_HEADING_ID = "manos-titulo";

type Hand = { studentId: string; name: string; since: string };

const prefersReducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * «Manos levantadas» (#219): who raised their hand, in order of arrival, with «Bajar». «Sacar a
 * alguien» picks only among them, never among the whole class. With projector mode on, the list
 * is not shown (only how many): just the chosen name, big, which the teacher says aloud anyway.
 */
export function ManosLevantadas() {
  const status = usePolling<{ hands: Hand[] }>("/api/clase/manos");
  const projector = useProjectorMode();
  const hands = status.kind === "ready" ? status.data.hands : null;
  const [picked, setPicked] = useState<{ name: string; final: boolean } | null>(null);
  const [news, setNews] = useState("");
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  useEffect(() => () => clearInterval(timer.current), []);

  function pick() {
    clearInterval(timer.current);
    const result = pickRaisedHand(hands ?? []);
    if (!result.ok) {
      setPicked(null);
      setNews(result.message);
      return;
    }
    const chosen = result.hand.name;
    const land = () => {
      setPicked({ name: chosen, final: true });
      setNews(`Ha salido ${chosen}.`);
    };
    const names = (hands ?? []).map((h) => h.name);
    // A short shuffle through the raised hands (about 1 s), none with «reduce motion» or one hand.
    if (prefersReducedMotion() || names.length < 2) return land();
    setNews("");
    let step = 0;
    timer.current = setInterval(() => {
      step++;
      if (step >= 10) {
        clearInterval(timer.current);
        land();
      } else {
        setPicked({ name: names[step % names.length], final: false });
      }
    }, 100);
  }

  async function lower(url: string, done: string) {
    try {
      const res = await fetch(url, { method: "POST" });
      noteSession(res);
      if (!res.ok) throw new Error();
      setNews(done);
    } catch {
      setNews("No se ha podido bajar la mano. Vuelve a probar.");
    }
    status.refresh();
  }

  const count = hands?.length ?? 0;
  return (
    <section aria-labelledby={HANDS_HEADING_ID} className={`${ISLA} flex flex-col gap-3 p-4`}>
      <h2 id={HANDS_HEADING_ID} tabIndex={-1} className="text-2xl font-bold text-zinc-950 dark:text-zinc-50">
        Manos levantadas {hands && <span className="tabular-nums text-zinc-600 dark:text-zinc-400">({count})</span>}
      </h2>
      <div className="flex flex-wrap items-center gap-3">
        <Boton type="button" onClick={pick} className={`${BOTON_PRIMARIO} px-4 py-2 text-lg`}>
          Sacar a alguien
        </Boton>
        {!projector && count > 1 && (
          <Boton type="button" onClick={() => lower("/api/clase/manos/bajar-todas", "Manos bajadas.")} className={`${BOTON_SECUNDARIO} px-4 py-2 text-lg`}>
            Bajar todas
          </Boton>
        )}
        <span role="status" className="text-base text-zinc-700 dark:text-zinc-300">
          {news}
        </span>
      </div>

      {picked && (
        <p
          aria-hidden={!picked.final}
          className={`rounded-xl bg-sky-50 p-4 text-center font-bold tracking-tight text-sky-950 ring-2 ring-sky-300 dark:bg-sky-400/10 dark:text-sky-100 dark:ring-sky-400/40 ${projector ? "text-6xl" : "text-4xl"} ${picked.final ? "" : "opacity-60"}`}
        >
          {picked.name}
        </p>
      )}

      {!hands ? (
        <p className="text-lg text-zinc-700 dark:text-zinc-300">
          {status.kind === "loading" && status.failed ? "No se puede conectar con el servidor. Reintentando…" : "Cargando las manos…"}
        </p>
      ) : count === 0 ? (
        <p className="text-lg text-zinc-700 dark:text-zinc-300">Nadie ha levantado la mano.</p>
      ) : projector ? null : (
        <ol className="flex flex-col gap-2">
          {hands.map((h) => (
            <li key={h.studentId} className="flex items-center justify-between gap-3 rounded-lg bg-zinc-50 px-3 py-2 dark:bg-white/[0.04]">
              <span className="text-lg">
                <span className="font-semibold">{h.name}</span>{" "}
                <span className="text-base text-zinc-600 tabular-nums dark:text-zinc-400">· {formatClock(h.since)}</span>
              </span>
              <Boton
                type="button"
                onClick={() => lower(`/api/clase/manos/${h.studentId}/bajar`, `Mano de ${h.name} bajada.`)}
                className={`${BOTON_SECUNDARIO} px-3 py-1 text-base`}
                aria-label={`Bajar la mano de ${h.name}`}
              >
                Bajar
              </Boton>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
