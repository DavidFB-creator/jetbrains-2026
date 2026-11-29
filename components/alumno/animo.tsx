"use client";

import { useT } from "@/lib/i18n/cliente";
import { useEffect, useId, useState, type FormEvent } from "react";
import { BOTON_PRIMARIO, CAMPO, FOCO } from "@/components/ui/estilos";
import { Kodee } from "@/components/ui/kodee";
import { MOOD_IDS, MOOD_NOTE_MAX, MOODS, type MoodId } from "@/lib/clase/animo";

// «¿Cómo te ha ido?» after each solved exercise (#218, #222, #237), on top of /api/animo.
// It lives in the «Correcto» panel, so it only shows once the exercise is solved, and it never
// covers the code or the Tutor. Private: only the teacher sees it. One answer per exercise:
// answering again replaces it.

type Saved = { mood: MoodId; note: string | null };
type State = { kind: "loading" } | { kind: "asking" } | { kind: "saved"; saved: Saved; justSent: boolean };

export function AnimoEjercicio({ exerciseId }: { exerciseId: string }) {
  const t = useT();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [mood, setMood] = useState<MoodId | null>(null);
  const [nota, setNota] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = useId();

  // Their answer to this exercise, if they already gave one.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let saved: Saved | null = null;
      try {
        const res = await fetch(`/api/animo?exerciseId=${encodeURIComponent(exerciseId)}`, { cache: "no-store" });
        if (res.ok) saved = ((await res.json()) as { mood: Saved | null }).mood;
      } catch {
        // Unknown: ask, which is harmless (answering again replaces it).
      }
      if (!cancelled) setState(saved ? { kind: "saved", saved, justSent: false } : { kind: "asking" });
    })();
    return () => {
      cancelled = true;
    };
  }, [exerciseId]);

  async function enviar(event: FormEvent) {
    event.preventDefault();
    if (!mood) {
      setError(t("alumno.animo.eligeCara"));
      return;
    }
    setEnviando(true);
    setError(null);
    try {
      const res = await fetch("/api/animo", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ exerciseId, mood, note: nota.trim() || null }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string; mood?: MoodId; note?: string | null } | null;
      if (!res.ok) throw new Error(data?.error ?? t("familia.chat.alumno.noEnviado"));
      setState({ kind: "saved", saved: { mood, note: data?.note ?? null }, justSent: true });
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : t("familia.chat.alumno.sinConexion"));
    } finally {
      setEnviando(false);
    }
  }

  if (state.kind === "loading") return null;

  if (state.kind === "saved") {
    const { saved, justSent } = state;
    return (
      <div className="mt-4 flex items-center gap-3 border-t border-emerald-200 pt-3" role={justSent ? "status" : undefined}>
        <Kodee pose={justSent ? "corazon" : MOODS[saved.mood].pose} size="sm" className="-my-1" />
        <div className="min-w-0 flex-1 text-sm">
          <p className="font-semibold text-zinc-900">
            {justSent ? t("alumno.animo.gracias") : t("alumno.animo.yaContado")}
          </p>
          <p className="text-zinc-700">
            {t(`alumno.animo.caras.${saved.mood}`)}
            {saved.note ? ` · «${saved.note}»` : ""} · {t("alumno.animo.soloProfe")}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setMood(saved.mood);
            setNota(saved.note ?? "");
            setError(null);
            setState({ kind: "asking" });
          }}
          aria-label={t("alumno.animo.cambiarRespuesta")}
          className={`rounded-md text-sm font-semibold text-emerald-800 underline underline-offset-4 hover:text-emerald-950 ${FOCO}`}
        >
          {t("alumno.animo.cambiar")}
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={enviar} noValidate className="mt-4 border-t border-emerald-200 pt-3" aria-labelledby={`${id}-titulo`}>
      <p id={`${id}-titulo`} className="text-sm font-semibold text-zinc-900">
        {t("alumno.animo.pregunta")}{" "}
        <span className="font-normal text-zinc-700">{t("alumno.animo.paraQue")}</span>
      </p>
      <fieldset className="mt-2">
        <legend className="sr-only">{t("alumno.animo.leyenda")}</legend>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {MOOD_IDS.map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mood === m}
              onClick={() => {
                setMood(m);
                setError(null);
              }}
              className={`flex flex-col items-center gap-0.5 rounded-lg border border-zinc-300 bg-white px-1 py-1.5 hover:bg-zinc-50 aria-pressed:border-sky-700 aria-pressed:bg-sky-50 aria-pressed:ring-2 aria-pressed:ring-sky-700 ${FOCO}`}
            >
              <Kodee pose={MOODS[m].pose} size="sm" />
              <span className="text-sm font-semibold">{t(`alumno.animo.caras.${m}`)}</span>
            </button>
          ))}
        </div>
      </fieldset>
      {/* The sentence and «Enviar» once a face is chosen: before that, just the faces. */}
      {mood && (
        <div className="mt-3">
          <label htmlFor={`${id}-nota`} className="block text-sm font-semibold">
            {t("alumno.animo.frase")} <span className="font-normal text-zinc-600">{t("alumno.animo.opcional")}</span>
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
          <div className="mt-1 flex items-center justify-between gap-3">
            <p id={`${id}-cuenta`} className="text-xs text-zinc-600 tabular-nums">
              {nota.length}/{MOOD_NOTE_MAX}
            </p>
            <button type="submit" disabled={enviando} className={`${BOTON_PRIMARIO} px-4 py-2 text-sm`}>
              {enviando ? t("comun.chat.enviando") : t("alumno.animo.enviar")}
            </button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm font-medium text-red-700">
          {error}
        </p>
      )}
    </form>
  );
}
