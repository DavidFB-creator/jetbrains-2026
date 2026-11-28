"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, CAMPO, FOCO, FOCO_SOBRE_BARRA } from "@/components/ui/estilos";
import { Kodee } from "@/components/ui/kodee";
import { MOOD_IDS, MOOD_NOTE_MAX, MOODS, type MoodId } from "@/lib/clase/animo";
import { debeInvitar, msHastaInvitar } from "./animo-invitacion";

// «¿Cómo te ha ido?» (#222), on top of POST /api/animo (#218). Private: only the teacher sees it.
// The button in the bar and the invitation open the same dialog (an event, so the two can live
// in different places of the page).

const ABRIR = "radar:animo";
const INICIO = "radar-animo-inicio";
const CERRADA = "radar-animo-cerrada";

const leer = (clave: string) => {
  try {
    return sessionStorage.getItem(clave);
  } catch {
    return null;
  }
};
const escribir = (clave: string, valor: string) => {
  try {
    sessionStorage.setItem(clave, valor);
  } catch {
    // Not remembered: the invitation may come back after a reload, which is harmless.
  }
};

/** A smiling face, for the button in the bar. */
function IconoCara({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className}>
      <circle cx="12" cy="12" r="9" />
      <path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01" />
    </svg>
  );
}

/** In the student's bar: a discreet link to «¿Cómo te ha ido?». The text from very wide screens. */
export function BotonAnimo({ texto = false }: { texto?: boolean }) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={() => window.dispatchEvent(new Event(ABRIR))}
      title="¿Cómo te ha ido?"
      className={`inline-flex min-w-8 shrink-0 items-center justify-center gap-1.5 rounded-md text-sm text-zinc-300 hover:bg-white/10 hover:text-white ${texto ? "h-10 border border-white/15 px-3" : "h-8 px-1.5 2xl:px-2"} ${FOCO_SOBRE_BARRA}`}
    >
      <IconoCara className="size-4" />
      <span className={texto ? "" : "max-2xl:sr-only"}>¿Cómo te ha ido?</span>
    </button>
  );
}

/**
 * The invitation (a strip under the bar, once per session) and the dialog: Kodee's six faces as
 * big buttons, an optional sentence (140 at most) and «Enviar al profe». It never covers the
 * exercise or the Tutor by itself: the student opens it and closes it.
 */
export function AnimoAlumno({ todoResuelto }: { todoResuelto: boolean }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [invitar, setInvitar] = useState(false);
  const [mood, setMood] = useState<MoodId | null>(null);
  const [nota, setNota] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enviado, setEnviado] = useState(false);
  const id = useId();

  // The bar button opens it.
  useEffect(() => {
    const abrir = () => {
      setEnviado(false);
      setError(null);
      dialogo.current?.showModal();
    };
    window.addEventListener(ABRIR, abrir);
    return () => window.removeEventListener(ABRIR, abrir);
  }, []);

  // When to invite: after the student's last answer is known, and again when the 20 minutes are up.
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const inicio = Number(leer(INICIO)) || Date.now();
    escribir(INICIO, String(inicio));

    async function comprobar() {
      let ultima: number | null = null;
      try {
        const res = await fetch("/api/animo", { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as { mood: { createdAt: string } | null };
          ultima = data.mood ? new Date(data.mood.createdAt).getTime() : null;
        }
      } catch {
        // Unknown: the invitation may come, which is harmless.
      }
      if (cancelled) return;
      const ahora = Date.now();
      setInvitar(debeInvitar({ todoResuelto, inicioMs: inicio, ahoraMs: ahora, cerrada: leer(CERRADA) === "1", ultimaRespuestaMs: ultima }));
      const falta = msHastaInvitar(inicio, ahora);
      if (falta > 0) timer = setTimeout(() => void comprobar(), falta + 1000);
    }

    void comprobar();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [todoResuelto]);

  function cerrarInvitacion() {
    escribir(CERRADA, "1");
    setInvitar(false);
  }

  async function enviar(event: FormEvent) {
    event.preventDefault();
    if (!mood) {
      setError("Elige una de las caras.");
      return;
    }
    setEnviando(true);
    setError(null);
    try {
      const res = await fetch("/api/animo", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mood, note: nota.trim() || null }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) throw new Error(data?.error ?? "No se ha podido enviar. Prueba otra vez.");
      setEnviado(true);
      setInvitar(false);
      setMood(null);
      setNota("");
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "No se ha podido conectar. Prueba otra vez.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      {invitar && (
        <div className="border-b border-sky-200 bg-sky-50 text-sky-950 dark:border-sky-400/20 dark:bg-sky-400/10 dark:text-sky-100">
          <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 sm:px-6">
            <IconoCara className="size-5 shrink-0 text-sky-700 dark:text-sky-300" />
            <p className="flex-1 text-sm">
              <span className="font-semibold">¿Cómo te ha ido hoy?</span> Cuéntaselo al profe en un momento.
            </p>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event(ABRIR))}
              className={`rounded-md text-sm font-semibold text-sky-800 underline underline-offset-4 hover:text-sky-950 dark:text-sky-300 dark:hover:text-white ${FOCO}`}
            >
              Contestar
            </button>
            <button
              type="button"
              onClick={cerrarInvitacion}
              className={`rounded-md text-sm text-sky-900/80 hover:text-sky-950 dark:text-sky-200/80 dark:hover:text-white ${FOCO}`}
            >
              Ahora no
            </button>
          </div>
        </div>
      )}

      <dialog
        ref={dialogo}
        aria-labelledby={`${id}-titulo`}
        aria-describedby={`${id}-privado`}
        className="m-auto max-h-dvh w-full max-w-none bg-white p-0 text-zinc-900 backdrop:bg-zinc-950/50 max-sm:h-dvh sm:w-[34rem] sm:rounded-xl dark:bg-[#1b1c20] dark:text-zinc-100"
      >
        <div className="flex max-h-dvh flex-col">
          <div className="flex items-center justify-between gap-3 border-b border-zinc-200 px-4 py-3 dark:border-white/[0.07]">
            <h2 id={`${id}-titulo`} className="text-lg font-bold">
              ¿Cómo te ha ido?
            </h2>
            <form method="dialog">
              <button className={`${BOTON_SECUNDARIO} px-3 py-1.5 text-sm`}>Cerrar</button>
            </form>
          </div>

          {enviado ? (
            <div className="flex flex-col items-center gap-3 px-4 py-8 text-center" role="status">
              <Kodee pose="corazon" size="md" />
              <p className="text-lg font-semibold">¡Gracias! Se lo hemos contado al profe.</p>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">Solo lo ve tu profe.</p>
              <form method="dialog">
                <button className={`${BOTON_PRIMARIO} mt-2 px-4 py-2`}>Cerrar</button>
              </form>
            </div>
          ) : (
            <form onSubmit={enviar} noValidate className="flex min-h-0 flex-1 flex-col">
              <div className="flex-1 overflow-y-auto px-4 py-4">
                <p id={`${id}-privado`} className="mb-4 text-sm text-zinc-700 dark:text-zinc-300">
                  Elige la cara que mejor lo diga. <span className="font-semibold">Solo lo ve tu profe</span>, para saber a quién
                  acercarse.
                </p>
                <fieldset>
                  <legend className="sr-only">Cómo te ha ido</legend>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {MOOD_IDS.map((m) => (
                      <button
                        key={m}
                        type="button"
                        aria-pressed={mood === m}
                        onClick={() => {
                          setMood(m);
                          setError(null);
                        }}
                        className={`flex flex-col items-center gap-1 rounded-xl border border-zinc-300 bg-white px-2 py-3 hover:bg-zinc-50 aria-pressed:border-sky-700 aria-pressed:bg-sky-50 aria-pressed:ring-2 aria-pressed:ring-sky-700 dark:border-white/10 dark:bg-[#131417] dark:hover:bg-white/[0.06] dark:aria-pressed:border-sky-400 dark:aria-pressed:bg-sky-400/10 dark:aria-pressed:ring-sky-400 ${FOCO}`}
                      >
                        <Kodee pose={MOODS[m].pose} size="sm" />
                        <span className="text-base font-semibold">{MOODS[m].label}</span>
                      </button>
                    ))}
                  </div>
                </fieldset>
                <label htmlFor={`${id}-nota`} className="mt-4 block text-sm font-semibold">
                  Si quieres, cuéntalo en una frase <span className="font-normal text-zinc-600 dark:text-zinc-400">(opcional)</span>
                </label>
                <textarea
                  id={`${id}-nota`}
                  value={nota}
                  maxLength={MOOD_NOTE_MAX}
                  rows={2}
                  onChange={(e) => setNota(e.target.value)}
                  aria-describedby={`${id}-cuenta`}
                  className={`${CAMPO} mt-1 w-full resize-y`}
                />
                <p id={`${id}-cuenta`} className="mt-1 text-xs text-zinc-600 tabular-nums dark:text-zinc-400">
                  {nota.length}/{MOOD_NOTE_MAX}
                </p>
                {error && (
                  <p role="alert" className="mt-2 text-sm font-medium text-red-700 dark:text-red-400">
                    {error}
                  </p>
                )}
              </div>
              <div className="flex justify-end gap-2 border-t border-zinc-200 px-4 py-3 dark:border-white/[0.07]">
                <button type="submit" disabled={enviando} className={`${BOTON_PRIMARIO} px-4 py-2`}>
                  {enviando ? "Enviando…" : "Enviar al profe"}
                </button>
              </div>
            </form>
          )}
        </div>
      </dialog>
    </>
  );
}
