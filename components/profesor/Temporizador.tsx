"use client";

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
// «So en acabar»: on unless the teacher turned it off in this browser ("0").
const SOUND_KEY = "radar:temporizador:sonido";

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
  const [sound, setSoundState] = useState(true);
  const setSound = (on: boolean) => {
    setSoundState(on);
    try {
      window.localStorage.setItem(SOUND_KEY, on ? "1" : "0");
    } catch {
      // Without storage it still works, only until the page closes.
    }
  };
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
  // The teacher's choice for the sound, as this browser remembers it.
  useEffect(() => {
    const load = () => {
      try {
        setSoundState(window.localStorage.getItem(SOUND_KEY) !== "0");
      } catch {
        // Keep the default (on).
      }
    };
    load();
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
  // One more minute without stopping: the class needs a bit longer.
  const addMinute = () =>
    setTimer((prev) =>
      prev.kind === "running"
        ? { ...prev, durationMs: prev.durationMs + 60_000, endsAt: prev.endsAt + 60_000 }
        : prev.kind === "paused"
          ? { ...prev, durationMs: prev.durationMs + 60_000, leftMs: prev.leftMs + 60_000 }
          : prev,
    );
  const busy = timer.kind === "running" || timer.kind === "paused";
  return { timer, leftMs, busy, choose, start, pause, reset, addMinute, sound, setSound };
}

/**
 * «Temporizador» (#219): 1, 3, 5 or 10 minutes or a custom time; start, pause, reset. Big MM:SS
 * with projector mode on. Kodee runs while it runs and jumps when it ends, with a visual notice;
 * sound on by default (the browser remembers if the teacher turns it off). With «reduce motion», the countdown goes on, Kodee stays still (<Kodee>
 * uses its still image) and nothing blinks.
 */
export function Temporizador({ plegable = true }: { plegable?: boolean }) {
  const t = useT();
  const projector = useProjectorMode();
  const { timer, leftMs, busy, choose, start, pause, reset, addMinute, sound, setSound } = useTemporizador();
  // On its own page (not folded) it is the only thing on screen: as big as it gets.
  const grande = projector || !plegable;
  const fraction = timer.kind === "done" ? 0 : Math.min(1, Math.max(0, leftMs / timer.durationMs));
  const lastMinute = busy && leftMs <= 60_000;
  const [custom, setCustom] = useState("");
  const customMinutes = Number(custom);
  const customOk = Number.isInteger(customMinutes) && customMinutes >= 1 && customMinutes <= CUSTOM_MAX;

  return (
    // Folded in the panel (#241); on its own page, open. The heading is just the name.
    <Seccion
      id={TIMER_HEADING_ID}
      plegable={plegable}
      titulo={
        <>
          {t("profesor.secciones.temporizador")}
          {timer.kind === "done" && <span className="ml-2 rounded-md bg-amber-300 px-2 py-0.5 text-base text-zinc-950">{t("profesor.temporizador.tiempo")}</span>}
        </>
      }
    >

      {/* The number exactly in the middle; Kodee stands to its left without pushing it aside. */}
      <div className="flex justify-center">
        <div className="relative">
          {/* Not live: reading every second aloud would drown everything else. The end is announced below. */}
          <p
            className={`font-(family-name:--font-codigo) leading-none font-bold tabular-nums tracking-tight transition-colors ${
              lastMinute ? "text-amber-600" : timer.kind === "paused" ? "text-zinc-500" : "text-zinc-950"
            } ${grande ? "text-8xl sm:text-9xl lg:text-[12rem]" : "text-6xl"}`}
          >
            {formatTimer(leftMs)}
          </p>
          {(timer.kind === "running" || timer.kind === "done") && (
            <span aria-hidden className="absolute top-1/2 right-full mr-4 hidden -translate-y-1/2 sm:block">
              <Kodee pose={timer.kind === "running" ? "corriendo-2" : "saltando-1"} size={grande ? "md" : "sm"} />
            </span>
          )}
        </div>
      </div>

      {/* How much is left, at a glance from the back of the room: it empties as time runs out. */}
      <div aria-hidden className={`mx-auto w-full overflow-hidden rounded-full bg-zinc-200 ${grande ? "h-4 max-w-3xl" : "h-2 max-w-md"}`}>
        <div
          className={`h-full rounded-full transition-[width] duration-300 ease-linear motion-reduce:transition-none ${
            lastMinute ? "bg-amber-500" : "bg-sky-600"
          }`}
          style={{ width: `${fraction * 100}%` }}
        />
      </div>

      <p role="alert" className="min-h-0 text-center">
        {timer.kind === "done" && (
          <span className={`inline-block rounded-lg bg-amber-100 px-4 py-1 font-bold text-amber-950 ${grande ? "text-4xl" : "text-2xl"}`}>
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
        {busy && (
          <Boton type="button" onClick={addMinute} className={`${BOTON_SECUNDARIO} px-5 py-2 text-lg`}>
            +{t("profesor.temporizador.minutos", { n: 1 })}
          </Boton>
        )}
        <Boton type="button" onClick={reset} inactive={timer.kind === "ready"} className={`${BOTON_SECUNDARIO} px-5 py-2 text-lg`}>
          {t("profesor.temporizador.reiniciar")}
        </Boton>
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
