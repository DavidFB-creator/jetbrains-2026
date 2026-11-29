"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CABECERA_ISLA, FOCO, ISLA, TITULO_ISLA } from "@/components/ui/estilos";
import { ChatCaja, ChatLog, type Burbuja } from "@/components/ui/chat";
import { Kodee } from "@/components/ui/kodee";
import { useIdioma, useT } from "@/lib/i18n/cliente";
import { useStudentName } from "./modo-proyector";
import { noteSession } from "./sesion";
import {
  apiError,
  conversations,
  INBOX_REFRESH_MS,
  joinReply,
  replyTarget,
  senderLabel,
  shortWhen,
  unreadCount,
  type Conversation,
  type InboxMessage,
} from "./tutorias";
import { usePolling } from "./use-polling";

type Actions = {
  onReply: (id: number, reply: string) => Promise<string | null>;
  onRead: (id: number) => Promise<string | null>;
};

/** The inbox (#199), as a messaging app (#306): the conversations on the left, the open one on the right. */
export function BandejaTutorias() {
  const status = usePolling<{ messages: InboxMessage[] }>("/api/clase/tutorias/mensajes", INBOX_REFRESH_MS);
  const messages = status.kind === "ready" ? status.data.messages : [];
  const nameOf = useStudentName(messages.map((m) => m.studentId));
  const t = useT();

  /** null when it went well; otherwise the error to show. */
  async function send(url: string, body?: unknown): Promise<string | null> {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: body === undefined ? undefined : { "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      noteSession(res);
      if (!res.ok) return await apiError(res, t("profesor.tutorias.bandeja.falloGuardar"));
      status.refresh();
      return null;
    } catch {
      return t("profesor.comun.sinConexionOtraVez");
    }
  }

  return (
    <ListaMensajes
      messages={status.kind === "ready" ? messages : null}
      loadFailed={status.kind === "loading" ? status.failed : status.error}
      nameOf={(m) => nameOf({ id: m.studentId, name: m.studentName })}
      onReply={(id, reply) => send(`/api/clase/tutorias/mensajes/${id}/respuesta`, { reply })}
      onRead={(id) => send(`/api/clase/tutorias/mensajes/${id}/leido`)}
    />
  );
}

/**
 * The inbox itself. No requests here, so it can be tested on its own. `abierta`: the conversation
 * open at the start (tests).
 * - From md: two columns, the list and the open conversation, inside the island.
 * - On phones: the list; a tapped conversation covers the whole screen, with «← Tornar».
 */
export function ListaMensajes({
  messages,
  loadFailed = false,
  nameOf,
  onReply,
  onRead,
  abierta = null,
}: {
  messages: InboxMessage[] | null;
  loadFailed?: boolean;
  nameOf: (message: InboxMessage) => string;
  abierta?: string | null;
} & Actions) {
  const t = useT();
  const titleId = useId();
  const [open, setOpen] = useState<string | null>(abierta);
  const rows = useRef(new Map<string, HTMLButtonElement>());
  const list = messages ? conversations(messages) : [];
  const current = list.find((c) => c.key === open) ?? null;
  const unread = messages ? unreadCount(messages) : 0;

  function close() {
    const key = open;
    setOpen(null);
    // Back to the row it came from.
    if (key) requestAnimationFrame(() => rows.current.get(key)?.focus());
  }

  return (
    <section aria-labelledby={titleId} className={`${ISLA} flex min-h-0 flex-1 flex-col`}>
      <header className={CABECERA_ISLA}>
        <h2 id={titleId} className={TITULO_ISLA}>
          {t("profesor.tutorias.bandeja.titulo")}
        </h2>
        {messages && messages.length > 0 && (
          <p className="text-[13px] text-zinc-600">
            {unread === 1 ? t("profesor.tutorias.bandeja.sinLeerUno") : t("profesor.tutorias.bandeja.sinLeer", { n: unread })}
          </p>
        )}
      </header>
      {messages === null ? (
        <p role="status" className="p-5 text-lg text-zinc-700">
          {loadFailed ? t("profesor.tutorias.bandeja.falloCarga") : t("profesor.tutorias.bandeja.cargando")}
        </p>
      ) : messages.length === 0 ? (
        <div className="flex items-center gap-4 p-5">
          <Kodee pose="relajado" size="sm" />
          <p className="text-lg text-zinc-700">{t("profesor.tutorias.bandeja.vacio")}</p>
        </div>
      ) : (
        <>
          {loadFailed && (
            <p role="status" className="border-b border-zinc-200 bg-amber-50 px-5 py-2 text-base text-amber-800">
              {t("profesor.tutorias.bandeja.sinConexion")}
            </p>
          )}
          <div className="flex min-h-0 flex-1 flex-col md:grid md:grid-cols-[minmax(16rem,22rem)_1fr] md:grid-rows-1">
            <ul aria-label={t("profesor.tutorias.bandeja.conversaciones")} className="min-h-0 flex-1 divide-y divide-zinc-200 overflow-y-auto md:border-r md:border-zinc-200">
              {list.map((c) => (
                <li key={c.key}>
                  <FilaConversacion
                    conversation={c}
                    name={senderLabel(c, nameOf(c.messages[0]), t)}
                    who={nameOf(c.messages[0])}
                    selected={c.key === open}
                    onOpen={() => setOpen(c.key)}
                    register={(el) => {
                      if (el) rows.current.set(c.key, el);
                      else rows.current.delete(c.key);
                    }}
                  />
                </li>
              ))}
            </ul>
            {current ? (
              <Conversacion
                // A new conversation starts with an empty box.
                key={current.key}
                conversation={current}
                name={senderLabel(current, nameOf(current.messages[0]), t)}
                onBack={close}
                onReply={onReply}
                onRead={onRead}
              />
            ) : (
              <div className="hidden place-items-center bg-zinc-50 p-8 md:grid">
                <p className="max-w-72 text-center text-base text-zinc-600">{t("profesor.tutorias.bandeja.tria")}</p>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}

/** The initial, in a circle (the inbox has no alumnitos): «L», «H». */
function Inicial({ name }: { name: string }) {
  return (
    <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-sky-100 text-lg font-bold text-sky-800">
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

/** One row of the list: who, the last thing said and when, and how many unread. */
function FilaConversacion({
  conversation: c,
  name,
  who,
  selected,
  onOpen,
  register,
}: {
  conversation: Conversation;
  name: string;
  /** The student, for the initial: the family's row shows it too. */
  who: string;
  selected: boolean;
  onOpen: () => void;
  register: (el: HTMLButtonElement | null) => void;
}) {
  const { idioma, t } = useIdioma();
  return (
    <button
      type="button"
      ref={register}
      onClick={onOpen}
      aria-current={selected || undefined}
      className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-colors ${selected ? "bg-sky-50" : "hover:bg-zinc-50"} ${FOCO} focus-visible:outline-offset-[-2px]`}
    >
      <Inicial name={who} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-baseline gap-2">
          <span className="min-w-0 flex-1 truncate text-base font-semibold text-zinc-950">{name}</span>
          <span className={`shrink-0 text-xs ${c.unread > 0 ? "font-semibold text-sky-700" : "text-zinc-500"}`}>
            {shortWhen(c.last.at, undefined, idioma)}
          </span>
        </span>
        <span className="flex items-center gap-2">
          {/* Plain text: React escapes it, and nothing turns it into links or HTML. */}
          <span className="min-w-0 flex-1 truncate text-sm text-zinc-600">
            {c.last.mine && <span className="font-medium text-zinc-700">{t("profesor.tutorias.bandeja.tu")}: </span>}
            {c.last.text}
          </span>
          {c.unread > 0 && (
            <span className="grid min-w-5 shrink-0 place-items-center rounded-full bg-sky-700 px-1.5 text-xs font-bold text-white">
              <span aria-hidden>{c.unread}</span>
              <span className="sr-only">{c.unread === 1 ? t("profesor.tutorias.bandeja.sinLeerUno") : t("profesor.tutorias.bandeja.sinLeer", { n: c.unread })}</span>
            </span>
          )}
        </span>
      </span>
    </button>
  );
}

/**
 * The open conversation: the chat of components/ui/chat.tsx (#238), what they wrote on the left
 * and the teacher's replies on the right, and the box to answer. Opening it marks their messages
 * as read (and the ones that arrive while it is open), so they see ✓✓ on their side.
 */
function Conversacion({
  conversation: c,
  name,
  onBack,
  onReply,
  onRead,
}: { conversation: Conversation; name: string; onBack: () => void } & Actions) {
  const { idioma, t } = useIdioma();
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const boxId = useId();
  const titleId = useId();
  const title = useRef<HTMLHeadingElement>(null);
  const asked = useRef(new Set<number>());

  // Read as soon as it is open: each unread message once.
  useEffect(() => {
    for (const m of c.messages) {
      if (m.readAt === null && !asked.current.has(m.id)) {
        asked.current.add(m.id);
        void onRead(m.id);
      }
    }
  }, [c.messages, onRead]);

  // The focus to the conversation, so a screen reader starts here.
  useEffect(() => {
    title.current?.focus();
  }, []);

  const target = replyTarget(c);
  async function send() {
    if (sending || !draft.trim()) return;
    setSending(true);
    setError(null);
    const problem = await onReply(target.id, joinReply(target.base, draft));
    setSending(false);
    if (problem) setError(problem);
    else setDraft("");
  }

  const burbujas: Burbuja[] = c.messages.flatMap((m) => [
    { key: `m${m.id}`, mia: false, quien: name, text: m.body, pie: shortWhen(m.createdAt, undefined, idioma, true) },
    ...(m.reply !== null
      ? [
          {
            key: `r${m.id}`,
            mia: true,
            quien: t("profesor.tutorias.bandeja.tu"),
            text: m.reply,
            pie: m.repliedAt ? shortWhen(m.repliedAt, undefined, idioma, true) : undefined,
            // Sent (one grey tick) or seen by the student or the family (two blue ticks, #346).
            estado:
              m.replyReadAt !== null
                ? { leido: true, texto: t("profesor.tutorias.bandeja.respuestaLeida") }
                : { leido: false, texto: t("profesor.tutorias.bandeja.enviado") },
          },
        ]
      : []),
  ]);

  return (
    <section
      aria-labelledby={titleId}
      className="flex min-h-0 flex-col bg-white max-md:fixed max-md:inset-0 max-md:z-40 md:h-full"
    >
      <header className="flex items-center gap-3 border-b border-zinc-200 px-3 py-2.5 md:px-5">
        <button
          type="button"
          onClick={onBack}
          className={`inline-flex h-10 items-center gap-1 rounded-md px-2 text-base font-semibold text-sky-800 hover:bg-sky-50 md:hidden ${FOCO}`}
        >
          <span aria-hidden>←</span> {t("profesor.tutorias.bandeja.tornar")}
        </button>
        <h3 ref={title} id={titleId} tabIndex={-1} className="min-w-0 flex-1 truncate text-lg font-bold text-zinc-950 focus:outline-none">
          {name}
        </h3>
      </header>
      {/* #330: the bubbles from the bottom up, like any messaging app (few messages do not float at
          the top), and the box always at the bottom, outside the scroll. */}
      <ChatLog burbujas={burbujas} vacio={null} className="min-h-0 flex-1 px-3 py-4 md:px-5 [&>:first-child]:mt-auto" />
      <div className="shrink-0 px-3 pb-3 md:px-5">
        <ChatCaja
          id={boxId}
          etiqueta={t("profesor.tutorias.bandeja.respuestaPara", { nombre: name })}
          value={draft}
          onChange={setDraft}
          onSend={() => void send()}
          maxLength={target.room}
          enviando={sending}
          error={error}
        />
      </div>
    </section>
  );
}
