"use client";

import Link from "next/link";
import { FOCO } from "@/components/ui/estilos";
import { useT } from "@/lib/i18n/cliente";
import { INBOX_REFRESH_MS, unreadCount, type InboxMessage } from "./tutorias";
import { usePolling } from "./use-polling";

/** «Tutorías» in the panel's title bar (#199), with how many messages are unread. Every 10 s at most. */
export function EnlaceTutorias() {
  const status = usePolling<{ messages: InboxMessage[] }>("/api/clase/tutorias/mensajes", INBOX_REFRESH_MS);
  return <EnlaceTutoriasVista unread={status.kind === "ready" ? unreadCount(status.data.messages) : null} />;
}

/** The link itself: the count is announced politely when it changes. */
export function EnlaceTutoriasVista({ unread }: { unread: number | null }) {
  const t = useT();
  return (
    <Link
      href="/profesor/tutorias"
      // Same look as «Pizarra», next to it in the title bar.
      className={`inline-flex items-center gap-2 rounded-md px-2 py-1 text-sm font-semibold text-zinc-800 hover:bg-zinc-100 hover:text-zinc-950 ${FOCO}`}
    >
      {t("profesor.comun.tutorias")}
      <span aria-live="polite" className="inline-flex">
        {unread !== null && unread > 0 && (
          <span className="rounded-full bg-sky-400 px-2 py-0.5 text-xs font-bold text-zinc-950 tabular-nums">
            {unread}
            <span className="sr-only">{unread === 1 ? t("profesor.comun.sinLeerUno") : t("profesor.comun.sinLeer")}</span>
          </span>
        )}
      </span>
    </Link>
  );
}
