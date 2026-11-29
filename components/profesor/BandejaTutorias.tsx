"use client";

import { useId, useState } from "react";
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, CABECERA_ISLA, CAMPO, ISLA, TITULO_ISLA } from "@/components/ui/estilos";
import { Kodee } from "@/components/ui/kodee";
import { useIdioma, useT } from "@/lib/i18n/cliente";
import { Boton } from "./Boton";
import { useStudentName } from "./modo-proyector";
import { noteSession } from "./sesion";
import { apiError, formatWhen, INBOX_REFRESH_MS, senderLabel, unreadCount, type InboxMessage } from "./tutorias";
import { usePolling } from "./use-polling";

type Actions = {
  onReply: (id: number, reply: string) => Promise<string | null>;
  onRead: (id: number) => Promise<string | null>;
};

/** The inbox (#199): what students and families wrote, the unread first. */
export function BandejaTutorias() {
  const status = usePolling<{ messages: InboxMessage[] }>("/api/clase/tutorias/mensajes", INBOX_REFRESH_MS);
  const messages = status.kind === "ready" ? status.data.messages : [];
  const nameOf = useStudentName(messages.map((m) => m.studentId));
  const t = useT();

  /** null when it went well; otherwise the error to show next to that message. */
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

/** The list. No requests here, so it can be tested on its own. */
export function ListaMensajes({
  messages,
  loadFailed = false,
  nameOf,
  onReply,
  onRead,
}: {
  messages: InboxMessage[] | null;
  loadFailed?: boolean;
  nameOf: (message: InboxMessage) => string;
} & Actions) {
  const t = useT();
  const titleId = useId();
  const unread = messages ? unreadCount(messages) : 0;
  return (
    <section aria-labelledby={titleId} className={ISLA}>
      <header className={CABECERA_ISLA}>
        <h2 id={titleId} className={TITULO_ISLA}>
          {t("profesor.tutorias.bandeja.titulo")}
        </h2>
        {messages && messages.length > 0 && (
          <p className="text-[13px] text-zinc-600">{unread === 1 ? t("profesor.tutorias.bandeja.sinLeerUno") : t("profesor.tutorias.bandeja.sinLeer", { n: unread })}</p>
        )}
      </header>
      <div className="flex flex-col gap-4 p-5">
        {messages === null ? (
          <p role="status" className="text-lg text-zinc-700">
            {loadFailed ? t("profesor.tutorias.bandeja.falloCarga") : t("profesor.tutorias.bandeja.cargando")}
          </p>
        ) : messages.length === 0 ? (
          <div className="flex items-center gap-4">
            <Kodee pose="relajado" size="sm" />
            <p className="text-lg text-zinc-700">{t("profesor.tutorias.bandeja.vacio")}</p>
          </div>
        ) : (
          <>
            {loadFailed && (
              <p role="status" className="text-base text-amber-800">
                {t("profesor.tutorias.bandeja.sinConexion")}
              </p>
            )}
            <ul className="flex flex-col gap-4">
              {messages.map((m) => (
                <li key={m.id}>
                  <MensajeTutoria message={m} name={nameOf(m)} onReply={onReply} onRead={onRead} />
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}

function MensajeTutoria({ message, name, onReply, onRead }: { message: InboxMessage; name: string } & Actions) {
  const { idioma, t } = useIdioma();
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const replyId = useId();
  const unread = message.readAt === null;

  async function run(action: () => Promise<string | null>, onDone?: () => void) {
    setBusy(true);
    setError(null);
    const problem = await action();
    setBusy(false);
    if (problem) setError(problem);
    else onDone?.();
  }

  return (
    <article
      className={`flex flex-col gap-3 rounded-xl p-4 ring-1 ${unread ? "bg-sky-50 ring-sky-300" : "bg-white ring-zinc-300"}`}
    >
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 className="text-xl font-bold">{senderLabel(message, name, t)}</h3>
        <p className="text-base text-zinc-700">{formatWhen(message.createdAt, undefined, idioma)}</p>
        {unread && <span className="rounded-full bg-sky-700 px-2.5 py-0.5 text-sm font-semibold text-white">{t("profesor.tutorias.bandeja.etiquetaSinLeer")}</span>}
      </header>
      {/* Plain text: React escapes it, and nothing turns it into links or HTML. */}
      <p className="text-lg break-words whitespace-pre-wrap">{message.body}</p>

      {message.reply !== null && (
        <div className="rounded-lg bg-zinc-100 p-3">
          <p className="text-base font-semibold text-zinc-700">
            {t("profesor.tutorias.bandeja.tuRespuesta")}
            {message.repliedAt ? `, ${formatWhen(message.repliedAt, undefined, idioma)}` : ""}
          </p>
          <p className="text-lg break-words whitespace-pre-wrap">{message.reply}</p>
        </div>
      )}

      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (draft.trim()) void run(() => onReply(message.id, draft), () => setDraft(""));
        }}
      >
        <label htmlFor={replyId} className="text-base font-semibold">
          {message.reply === null ? t("profesor.tutorias.bandeja.contestar") : t("profesor.tutorias.bandeja.cambiar")}
        </label>
        <textarea
          id={replyId}
          value={draft}
          maxLength={1000}
          rows={2}
          onChange={(e) => setDraft(e.target.value)}
          className={`${CAMPO} text-lg`}
        />
        <div className="flex flex-wrap items-center gap-3">
          <Boton type="submit" inactive={busy || !draft.trim()} className={`${BOTON_PRIMARIO} px-4 py-2 text-base`}>
            {t("profesor.tutorias.bandeja.enviar")}
          </Boton>
          {unread && (
            <Boton type="button" inactive={busy} onClick={() => void run(() => onRead(message.id))} className={`${BOTON_SECUNDARIO} px-4 py-2 text-base`}>
              {t("profesor.tutorias.bandeja.leido")}
            </Boton>
          )}
        </div>
        {error && (
          <p role="alert" className="text-base text-red-700">
            {error}
          </p>
        )}
      </form>
    </article>
  );
}
