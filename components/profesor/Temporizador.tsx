"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, CAMPO } from "@/components/ui/estilos";
import { Kodee } from "@/components/ui/kodee";
import { Boton } from "./Boton";
import { useProjectorMode } from "./modo-proyector";
import { Seccion } from "./Seccion";
import { useT } from "@/lib/i18n/cliente";

export const TIMER_HEADING_ID = "temporizador-titulo";
const PRESETS = [1, 3, 5, 10] as const;
const CUSTOM_MAX = 60;

/** 75 s → «01:15». Always MM:SS. */
export function formatTimer(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

type Timer =
  | { kind: "ready"; durationMs: number }
  | { kind: "running"; durationMs: number; endsAt: number }
  | { kind: "paused"; durationMs: number; leftMs: number }
  | { kind: "done"; durationMs: number };

/** A short, soft beep (Web Audio), only if the teacher turned the sound on. */
function beep() {
  try {
    const audio = new AudioContext();
    const tone = audio.createOscillator();
    const gain = audio.createGain();
    tone.frequency.value = 880;
    gain.gain.setValueAtTime(0.15, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.6);
    tone.connect(gain).connect(audio.destination);
    tone.start();
    tone.stop(audio.currentTime + 0.6);
    tone.onended = () => void audio.close();
  } catch {
    // No sound available: the visual notice is enough.
  }
}

const TIMER_KEY = "radar:temporizador";

function storedTimer(): Timer | null {
  try {
    const value = JSON.parse(window.localStorage.getItem(TIMER_KEY) ?? "null") as Timer | null;
    return value && typeof value.kind === "string" && typeof value.durationMs === "number" ? value : null;
  } catch {
    return null;
  }
}

/**
 * The timer's state (#219), kept in this browser (localStorage, #313): the panel's timer and the
 * whiteboard's are the same one, so it keeps counting when the teacher goes from one to the other,
 * and other tabs follow it. Only in the teacher's browser, no API.
 */
export function useTemporizador() {
  const [timer, setTimerState] = useState<Timer>({ kind: "ready", durationMs: 5 * 60_000 });
  const [now, setNow] = useState(0); // only read while running: start() sets it (no Date.now() while prerendering)
  const [sound, setSound] = useState(false);
  const soundRef = useRef(sound);

  const setTimer = (update: Timer | ((prev: Timer) => Timer)) =>
    setTimerState((prev) => {
      const next = typeof update === "function" ? update(prev) : update;
      try {
        window.localStorage.setItem(TIMER_KEY, JSON.stringify(next));
      } catch {
        // Without storage it still works, only on this page.
      }
      return next;
    });

  // The stored one when the page opens, and whatever another tab does with it.
  useEffect(() => {
    const load = () => {
      const stored = storedTimer();
      if (!stored) return;
      setNow(Date.now());
      setTimerState(stored);
    };
    load();
    const onStorage = (e: StorageEvent) => {
      if (e.key === TIMER_KEY) load();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  useEffect(() => {
    soundRef.current = sound;
  }, [sound]);

  useEffect(() => {
    if (timer.kind !== "running") return;
    const id = setInterval(() => {
      const ahora = Date.now();
      setNow(ahora);
      if (ahora >= timer.endsAt) {
        clearInterval(id);
        setTimer({ kind: "done", durationMs: timer.durationMs });
        if (soundRef.current) beep();
      }
    }, 250);
    return () => clearInterval(id);
  }, [timer]);

  const leftMs =
    timer.kind === "running" ? timer.endsAt - now : timer.kind === "paused" ? timer.leftMs : timer.kind === "done" ? 0 : timer.durationMs;

  const choose = (minutes: number) => setTimer({ kind: "ready", durationMs: minutes * 60_000 });
  const start = () => {
    const ahora = Date.now();
    setNow(ahora);
    setTimer((prev) => ({ kind: "running", durationMs: prev.durationMs, endsAt: ahora + (prev.kind === "paused" ? prev.leftMs : prev.durationMs) }));
  };
  const pause = () => setTimer((prev) => (prev.kind === "running" ? { kind: "paused", durationMs: prev.durationMs, leftMs: prev.endsAt - Date.now() } : prev));
  const reset = () => setTimer((prev) => ({ kind: "ready", durationMs: prev.durationMs }));
  const busy = timer.kind === "running" || timer.kind === "paused";
  return { timer, leftMs, busy, choose, start, pause, reset, sound, setSound };
}

/**
 * «Temporizador» (#219): 1, 3, 5 or 10 minutes or a custom time; start, pause, reset. Big MM:SS
 * with projector mode on. Kodee runs while it runs and jumps when it ends, with a visual notice;
 * sound only if turned on. With «reduce motion», the countdown goes on, Kodee stays still (<Kodee>
 * uses its still image) and nothing blinks. The whiteboard is one click away (#313).
 */
export function Temporizador() {
  const t = useT();
  const projector = useProjectorMode();
  const { timer, leftMs, busy, choose, start, pause, reset, sound, setSound } = useTemporizador();
  const [custom, setCustom] = useState("");
  const customMinutes = Number(custom);
  const customOk = Number.isInteger(customMinutes) && customMinutes >= 1 && customMinutes <= CUSTOM_MAX;

  return (
    // Folded (#241). While it runs, the heading shows the time left, so it can stay closed.
    <Seccion
      id={TIMER_HEADING_ID}
      plegable
      titulo={
        <>
          {t("profesor.secciones.temporizador")}
          {busy && <span className="ml-2 font-(family-name:--font-codigo) font-normal tabular-nums text-zinc-600">{formatTimer(leftMs)}</span>}
          {timer.kind === "done" && <span className="ml-2 rounded-md bg-amber-300 px-2 py-0.5 text-base text-zinc-950">{t("profesor.temporizador.tiempo")}</span>}
        </>
      }
    >

      {/* flex-wrap: with the big projector digits, Kodee goes on its own line instead of spilling out. */}
      <div className="flex flex-wrap items-center justify-center gap-x-4">
        {timer.kind === "running" && <Kodee pose="corriendo-2" size="sm" />}
        {timer.kind === "done" && <Kodee pose="saltando-1" size="sm" />}
        {/* Not live: reading every second aloud would drown everything else. The end is announced below. */}
        <p
          className={`font-(family-name:--font-codigo) font-bold tabular-nums tracking-tight text-zinc-950 ${projector ? "text-9xl" : "text-6xl"}`}
        >
          {formatTimer(leftMs)}
        </p>
      </div>

      <p role="alert" className="min-h-0 text-center">
        {timer.kind === "done" && (
          <span className={`inline-block rounded-lg bg-amber-100 px-4 py-1 font-bold text-amber-950 ${projector ? "text-4xl" : "text-2xl"}`}>
            {t("profesor.temporizador.tiempo")}
          </span>
        )}
      </p>

      <div className="flex flex-wrap items-center justify-center gap-3">
        {timer.kind === "running" ? (
          <Boton type="button" onClick={pause} className={`${BOTON_PRIMARIO} px-5 py-2 text-lg`}>
            {t("profesor.temporizador.pausar")}
          </Boton>
        ) : (
          timer.kind !== "done" && (
            <Boton type="button" onClick={start} className={`${BOTON_PRIMARIO} px-5 py-2 text-lg`}>
              {timer.kind === "paused" ? t("profesor.temporizador.seguir") : t("profesor.temporizador.iniciar")}
            </Boton>
          )
        )}
        <Boton type="button" onClick={reset} inactive={timer.kind === "ready"} className={`${BOTON_SECUNDARIO} px-5 py-2 text-lg`}>
          {t("profesor.temporizador.reiniciar")}
        </Boton>
        <Link href="/profesor/pizarra" className={`${BOTON_SECUNDARIO} px-5 py-2 text-lg`}>
          {t("profesor.temporizador.abrirPizarra")}
        </Link>
      </div>

      {/* Choosing a time: hidden while it counts, so a click never changes it by mistake. */}
      {!busy && (
        <div className="flex flex-wrap items-center justify-center gap-2" role="group" aria-label={t("profesor.temporizador.duracion")}>
          {PRESETS.map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={timer.durationMs === m * 60_000}
              onClick={() => choose(m)}
              className={`${BOTON_SECUNDARIO} px-3 py-1.5 text-base aria-pressed:border-sky-700 aria-pressed:bg-sky-700 aria-pressed:text-white aria-pressed:hover:bg-sky-800`}
            >
              {t("profesor.temporizador.minutos", { n: m })}
            </button>
          ))}
          <form
            className="flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (customOk) choose(customMinutes);
            }}
          >
            <label htmlFor="temporizador-minutos" className="text-base">
              {t("profesor.temporizador.otro")}
            </label>
            <input
              id="temporizador-minutos"
              type="number"
              inputMode="numeric"
              min={1}
              max={CUSTOM_MAX}
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              className={`${CAMPO} w-20 text-base`}
            />
            <span className="text-base">{t("profesor.temporizador.min")}</span>
            <Boton type="submit" inactive={!customOk} className={`${BOTON_SECUNDARIO} px-3 py-1.5 text-base`}>
              {t("profesor.temporizador.poner")}
            </Boton>
          </form>
        </div>
      )}

      <label className="flex items-center justify-center gap-2 text-base text-zinc-700">
        <input type="checkbox" checked={sound} onChange={(e) => setSound(e.target.checked)} className="size-4" />
        {t("profesor.temporizador.sonido")}
      </label>
    </Seccion>
  );
}

/**
 * The same timer, small, for the whiteboard's toolbar (#313): the time, a duration while it is
 * stopped, start or pause, and reset, with the same buttons as the rest of the bar.
 */
export function TemporizadorCompacto() {
  const t = useT();
  const { timer, leftMs, busy, choose, start, pause, reset } = useTemporizador();
  const minutes = timer.durationMs / 60_000;
  const options = PRESETS.includes(minutes as (typeof PRESETS)[number]) ? [...PRESETS] : [...PRESETS, minutes].sort((a, b) => a - b);
  return (
    <div role="group" aria-label={t("profesor.secciones.temporizador")} className="ml-auto flex items-center gap-2">
      <span
        className={`font-(family-name:--font-codigo) text-xl font-bold tabular-nums ${timer.kind === "done" ? "rounded-md bg-amber-300 px-2 text-zinc-950" : "text-zinc-950"}`}
      >
        {timer.kind === "done" ? t("profesor.temporizador.tiempo") : formatTimer(leftMs)}
      </span>
      <span role="alert" className="sr-only">
        {timer.kind === "done" ? t("profesor.temporizador.tiempo") : ""}
      </span>
      {!busy && timer.kind !== "done" && (
        <select
          aria-label={t("profesor.temporizador.duracion")}
          value={minutes}
          onChange={(e) => choose(Number(e.target.value))}
          className={`${CAMPO} h-10 py-0 text-sm`}
        >
          {options.map((m) => (
            <option key={m} value={m}>
              {t("profesor.temporizador.minutos", { n: m })}
            </option>
          ))}
        </select>
      )}
      {timer.kind === "running" ? (
        <Boton type="button" onClick={pause} className={`${BOTON_PRIMARIO} h-10 px-3 text-sm`}>
          {t("profesor.temporizador.pausar")}
        </Boton>
      ) : (
        timer.kind !== "done" && (
          <Boton type="button" onClick={start} className={`${BOTON_PRIMARIO} h-10 px-3 text-sm`}>
            {timer.kind === "paused" ? t("profesor.temporizador.seguir") : t("profesor.temporizador.iniciar")}
          </Boton>
        )
      )}
      <Boton type="button" onClick={reset} inactive={timer.kind === "ready"} className={`${BOTON_SECUNDARIO} h-10 px-3 text-sm`}>
        {t("profesor.temporizador.reiniciar")}
      </Boton>
    </div>
  );
}
