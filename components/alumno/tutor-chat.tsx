"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { MAX_MESSAGE_LENGTH } from "@/app/api/tutor/limites";
import { TUTOR_OPENING } from "@/lib/ai/tutor-escalera";
import { FOCO } from "./estilos";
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
      className="flex h-full max-h-[36rem] min-h-80 flex-col rounded-lg border border-zinc-200 dark:border-zinc-800"
    >
      <header className="border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <h2 id={`${inputId}-title`} className="font-medium">
          Tutor
        </h2>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">Te ayuda con preguntas y pistas, no con la solución.</p>
      </header>

      <div ref={logRef} role="log" aria-live="polite" className="flex flex-1 flex-col gap-2 overflow-y-auto p-4">
        {shown.length === 0 && (
          <p className="m-auto max-w-56 text-center text-sm text-zinc-500 dark:text-zinc-400">
            Si te atascas, escríbeme qué crees que pasa y lo pensamos juntos.
          </p>
        )}
        {shown.map((message, index) => (
          <p
            key={index}
            className={`max-w-[85%] rounded-lg px-3 py-2 text-sm whitespace-pre-wrap ${
              message.role === "student"
                ? "self-end bg-indigo-600 text-white"
                : "self-start bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100"
            }`}
          >
            <span className="sr-only">{message.role === "student" ? "Tú: " : "Tutor: "}</span>
            {message.text}
          </p>
        ))}
        {sending && (
          <p className="self-start rounded-lg bg-zinc-100 px-3 py-2 text-sm text-zinc-600 italic dark:bg-zinc-800 dark:text-zinc-300">
            El tutor está pensando
            <span aria-hidden className="motion-safe:animate-pulse">
              …
            </span>
          </p>
        )}
      </div>

      <form onSubmit={send} className="flex flex-col gap-2 border-t border-zinc-200 p-3 dark:border-zinc-800">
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
          placeholder="Escribe aquí. Enter envía; Mayús + Enter, salto de línea."
          className="resize-none rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        />
        {error && (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
        <button
          type="submit"
          aria-disabled={sending || draft.trim() === ""}
          className={`self-end rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:hover:bg-indigo-600 ${FOCO}`}
        >
          Enviar
        </button>
      </form>
    </section>
  );
}
