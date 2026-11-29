"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { MAX_MESSAGE_LENGTH } from "@/app/api/tutor/limites";
import { TUTOR_OPENING } from "@/lib/ai/tutor-escalera";
import { APARECE, BOTON_PRIMARIO, CABECERA_ISLA, CAMPO, ISLA, TITULO_ISLA } from "@/components/ui/estilos";
import { IconoEnviar } from "@/components/ui/iconos";
import { Kodee } from "@/components/ui/kodee";
import { RadarTutor } from "@/components/ui/radar";
import { onProposal, tutorMessageSent } from "./tutor-enlace";

export type ChatMessage = { role: "student" | "tutor"; text: string };

type Props = {
  exerciseId: string;
  /** Saved conversation, oldest first: it survives a reload. */
  initialMessages: ChatMessage[];
  /** The student has failed this exercise at least once. */
  hasFailed: boolean;
};

/** Chat with the Tutor, next to the exercise. Questions and hints, never the solution. */
export function TutorChat({ exerciseId, initialMessages, hasFailed }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const inputId = useId();

  const shown: ChatMessage[] =
    messages.length === 0 && hasFailed ? [{ role: "tutor", text: TUTOR_OPENING }] : messages;

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [shown.length, sending]);

  // A message the exercise proposes (after a wrong prediction): it goes in the
  // box, editable, unless the student is already writing something.
  useEffect(
    () =>
      onProposal((proposal) => {
        if (proposal.exerciseId !== exerciseId) return;
        setDraft((current) => (current.trim() === "" ? proposal.text : current));
        if (proposal.focus) {
          inputRef.current?.scrollIntoView({ block: "center" });
          inputRef.current?.focus({ preventScroll: true });
        }
      }),
    [exerciseId],
  );

  async function send(event?: FormEvent) {
    event?.preventDefault();
    const text = draft.trim();
    if (text === "" || sending) return;
    setSending(true);
    setError(null);
    // Keep the opening question in the conversation the student sees.
    setMessages([...shown, { role: "student", text }]);
    setDraft("");
    try {
      const response = await fetch("/api/tutor", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ exerciseId, message: text }),
      });
      const body = (await response.json().catch(() => null)) as { reply?: string; error?: string } | null;
      if (!response.ok || !body?.reply) {
        giveBack(text, body?.error ?? "El tutor no ha podido contestar. Inténtalo otra vez.");
      } else {
        setMessages((current) => [...current, { role: "tutor", text: body.reply! }]);
        tutorMessageSent(exerciseId);
      }
    } catch {
      giveBack(text, "No hay conexión con el servidor. Inténtalo otra vez.");
    } finally {
      setSending(false);
    }
  }

  /** The message was not sent: take it out of the conversation and put it back in the box. */
  function giveBack(text: string, message: string) {
    setError(message);
    setMessages(shown);
    // Keep what the student may have started typing while waiting.
    setDraft((current) => (current.trim() === "" ? text : `${text}\n${current}`));
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void send();
    }
  }

  return (
    <section
      aria-labelledby={`${inputId}-title`}
      className={`flex h-full max-h-[38rem] min-h-96 flex-col overflow-hidden ${ISLA}`}
    >
      <header className={CABECERA_ISLA}>
        <div className="flex items-center gap-2.5">
          {/* The Tutor's face is the app's radar: it sweeps while the Tutor thinks. */}
          <RadarTutor pensando={sending} className="size-6" />
          <h2 id={`${inputId}-title`} className={TITULO_ISLA}>
            Tutor
          </h2>
        </div>
      </header>

      <div ref={logRef} role="log" aria-live="polite" className="flex flex-1 flex-col gap-2.5 overflow-y-auto p-4">
        {shown.length === 0 && (
          <div className="m-auto flex max-w-60 flex-col items-center gap-3 text-center">
            <RadarTutor className="size-10" />
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Soy tu tutor. Si te atascas, cuéntame qué crees que pasa y lo pensamos juntos. La solución la pones tú.
            </p>
          </div>
        )}
        {shown.map((message, index) => (
          <p
            key={index}
            className={`max-w-[85%] rounded-lg px-3 py-2 text-sm leading-relaxed whitespace-pre-wrap ${APARECE} ${
              message.role === "student"
                ? "self-end bg-sky-700 text-white"
                : "self-start bg-zinc-100 text-zinc-900 dark:bg-white/[0.06] dark:text-zinc-100"
            }`}
          >
            <span className="sr-only">{message.role === "student" ? "Tú: " : "Tutor: "}</span>
            {message.text}
          </p>
        ))}
        {sending && (
          <p
            className={`flex items-center gap-2 self-start rounded-lg bg-zinc-100 px-3 py-2 text-sm text-zinc-600 italic dark:bg-white/[0.06] dark:text-zinc-300 ${APARECE}`}
          >
            <Kodee pose="corriendo-1" size="sm" />
            El tutor está pensando…
          </p>
        )}
      </div>

      <form onSubmit={send} className="flex flex-col gap-2 border-t border-zinc-200 p-3 dark:border-white/[0.07]">
        <label htmlFor={inputId} className="sr-only">
          Mensaje para el tutor
        </label>
        <textarea
          ref={inputRef}
          id={inputId}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onKeyDown}
          rows={2}
          maxLength={MAX_MESSAGE_LENGTH}
          placeholder="Escribe aquí"
          aria-describedby={`${inputId}-teclas`}
          className={`resize-none text-sm ${CAMPO}`}
        />
        {/* The keys were in the placeholder (#235): screen readers still hear them. */}
        <p id={`${inputId}-teclas`} className="sr-only">
          Enter envía; Mayús + Enter, salto de línea.
        </p>
        {error && (
          <div className="flex items-center gap-2">
            {/* The AI failed, never the student's fault (#197). */}
            <Kodee pose="triste-1" size="sm" />
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
          </div>
        )}
        <button
          type="submit"
          aria-disabled={sending || draft.trim() === ""}
          className={`${BOTON_PRIMARIO} self-end px-4 py-2 text-sm`}
        >
          <IconoEnviar className="size-4" />
          Enviar
        </button>
      </form>
    </section>
  );
}
