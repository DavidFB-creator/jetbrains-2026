"use client";

import { forwardRef, useEffect, useRef, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { APARECE, BOTON_PRIMARIO, CAMPO } from "./estilos";
import { IconoEnviar } from "./iconos";

// A chat that looks like the Tutor's (components/alumno/tutor-chat.tsx), for the messages with
// the teacher (#238): bubbles, mine on the right and the other side's on the left, a small time,
// the box to write at the bottom and the scroll on the last message.

export type Burbuja = {
  key: string;
  /** Mine (right, blue) or the other side's (left, grey). */
  mia: boolean;
  /** Who it is, for screen readers: «Tú», «El profe». */
  quien: string;
  text: string;
  /** Under the bubble, small: «12 dic, 16:20 · Leído». */
  pie?: ReactNode;
};

/**
 * The conversation, oldest first. `role="log"` with `aria-live="polite"`: new bubbles are read
 * out, like in the Tutor. It scrolls to the last one when one arrives.
 */
export function ChatLog({ burbujas, vacio, className = "" }: { burbujas: readonly Burbuja[]; vacio: ReactNode; className?: string }) {
  const log = useRef<HTMLDivElement>(null);
  // Whether the reader is at the bottom: then the log stays there when it changes size (a dialog
  // that opens, where it had no height yet; a phone turned round). If they scrolled up to read,
  // it is left alone.
  const pegado = useRef(true);
  const abajo = () => log.current?.scrollTo({ top: log.current.scrollHeight });

  useEffect(() => {
    pegado.current = true;
    abajo();
  }, [burbujas.length]);

  useEffect(() => {
    const el = log.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      if (pegado.current) abajo();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={log}
      role="log"
      aria-live="polite"
      onScroll={(e) => {
        const el = e.currentTarget;
        pegado.current = el.scrollHeight - el.clientHeight - el.scrollTop < 24;
      }}
      className={`flex flex-col gap-2.5 overflow-y-auto ${className}`}
    >
      {burbujas.length === 0 && <div className="m-auto max-w-64 text-center text-sm text-zinc-600 dark:text-zinc-400">{vacio}</div>}
      {burbujas.map((b) => (
        <div key={b.key} className={`flex max-w-[85%] flex-col gap-0.5 ${APARECE} ${b.mia ? "items-end self-end" : "items-start self-start"}`}>
          <p
            className={`rounded-lg px-3 py-2 text-sm leading-relaxed break-words whitespace-pre-wrap ${
              b.mia ? "bg-sky-700 text-white" : "bg-zinc-100 text-zinc-900 dark:bg-white/[0.06] dark:text-zinc-100"
            }`}
          >
            <span className="sr-only">{b.quien}: </span>
            {b.text}
          </p>
          {b.pie && <p className="px-1 text-xs text-zinc-600 dark:text-zinc-400">{b.pie}</p>}
        </div>
      ))}
    </div>
  );
}

type CajaProps = {
  id: string;
  /** For screen readers: «Mensaje para el profe». */
  etiqueta: string;
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  maxLength: number;
  enviando: boolean;
  error?: string | null;
  /** Above the box: who is writing, a notice… */
  antes?: ReactNode;
  /** Under the box, next to the counter: «¡Enviado!»… */
  estado?: ReactNode;
};

/**
 * The box to write, like the Tutor's: «Escribe aquí», Enter sends and Mayús + Enter makes a new
 * line. The parent puts the focus back in it after sending (the ref goes to the textarea).
 */
export const ChatCaja = forwardRef<HTMLTextAreaElement, CajaProps>(function ChatCaja(
  { id, etiqueta, value, onChange, onSend, maxLength, enviando, error, antes, estado },
  ref,
) {
  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      onSend();
    }
  }
  function onSubmit(event: FormEvent) {
    event.preventDefault();
    onSend();
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-2 border-t border-zinc-200 pt-3 dark:border-white/[0.07]">
      {antes}
      <label htmlFor={id} className="sr-only">
        {etiqueta}
      </label>
      <textarea
        ref={ref}
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        rows={2}
        maxLength={maxLength}
        placeholder="Escribe aquí"
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-teclas ${id}-cuenta${error ? ` ${id}-error` : ""}`}
        className={`resize-none text-sm ${CAMPO}`}
      />
      <p id={`${id}-teclas`} className="sr-only">
        Enter envía; Mayús + Enter, salto de línea.
      </p>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm font-medium text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p id={`${id}-cuenta`} className="text-xs text-zinc-600 tabular-nums dark:text-zinc-400">
          {value.length}/{maxLength}
        </p>
        <div role="status" className="min-w-0 flex-1 text-sm">
          {estado}
        </div>
        <button type="submit" aria-disabled={enviando || value.trim() === "" || undefined} className={`${BOTON_PRIMARIO} px-4 py-2 text-sm`}>
          <IconoEnviar className="size-4" />
          {enviando ? "Enviando…" : "Enviar"}
        </button>
      </div>
    </form>
  );
});
