"use client";

import { TextoConCodigo } from "@/components/ui/texto-con-codigo";
import { useT } from "@/lib/i18n/cliente";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { MAX_MESSAGE_LENGTH } from "@/app/api/tutor/limites";
import { ChatCaja } from "@/components/ui/chat";
import { APARECE, CABECERA_ISLA, ISLA, TITULO_ISLA } from "@/components/ui/estilos";
import { Kodee } from "@/components/ui/kodee";
import { KodeeEscribe, useEscribiendo } from "./kodee-escribe";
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
  const t = useT();
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [draft, setDraft] = useState("");
  // Kodee «writes» while the student types (#323).
  const { escribiendo, marcar } = useEscribiendo();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const inputId = useId();

  const shown: ChatMessage[] =
    messages.length === 0 && hasFailed ? [{ role: "tutor", text: t("alumno.tutor.apertura") }] : messages;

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
        giveBack(text, body?.error ?? t("alumno.tutor.noContesta"));
      } else {
        setMessages((current) => [...current, { role: "tutor", text: body.reply! }]);
        tutorMessageSent(exerciseId);
      }
    } catch {
      giveBack(text, t("alumno.tutor.sinConexion"));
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

  return (
    <section
      aria-labelledby={`${inputId}-title`}
      className={`flex h-full max-h-[38rem] min-h-96 flex-col overflow-hidden ${ISLA}`}
    >
      <header className={CABECERA_ISLA}>
        <h2 id={`${inputId}-title`} className={TITULO_ISLA}>
          {t("alumno.tutor.titulo")}
        </h2>
        <KodeeEscribe escribiendo={escribiendo} />
      </header>

      <div ref={logRef} role="log" aria-live="polite" className="flex flex-1 flex-col gap-2.5 overflow-y-auto p-4">
        {shown.length === 0 && (
          <div className="m-auto max-w-60 text-center">
            <p className="text-sm text-zinc-600">
              {t("alumno.tutor.bienvenida")}
            </p>
          </div>
        )}
        {shown.map((message, index) => (
          <p
            key={index}
            className={`max-w-[85%] rounded-lg px-3 py-2 text-sm leading-relaxed whitespace-pre-wrap ${APARECE} ${
              message.role === "student"
                ? "self-end bg-sky-700 text-white"
                : "self-start border border-zinc-300 bg-zinc-200 text-zinc-950"
            }`}
          >
            <span className="sr-only">{message.role === "student" ? t("alumno.tutor.srTu") : t("alumno.tutor.srTutor")} </span>
            <TextoConCodigo>{message.text}</TextoConCodigo>
          </p>
        ))}
        {sending && (
          <p
            className={`flex items-center gap-2 self-start rounded-lg bg-zinc-100 px-3 py-2 text-sm text-zinc-600 italic ${APARECE}`}
          >
            <Kodee pose="corriendo-1" size="sm" />
            {t("alumno.tutor.pensando")}
          </p>
        )}
      </div>

      {/* The same box as the chat with the teacher (#289, components/ui/chat.tsx), right under the messages. */}
      <div className="px-3 pb-3">
        <ChatCaja
          ref={inputRef}
          id={inputId}
          etiqueta={t("alumno.tutor.etiqueta")}
          value={draft}
          onChange={(value) => {
            setDraft(value);
            marcar();
          }}
          onSend={() => void send()}
          maxLength={MAX_MESSAGE_LENGTH}
          enviando={sending}
          error={error}
        />
      </div>
    </section>
  );
}
