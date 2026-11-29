"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChatCaja, ChatLog, type Burbuja } from "@/components/ui/chat";
import { HUECO } from "@/components/ui/estilos";
import { Kodee } from "@/components/ui/kodee";
import { useIdioma } from "@/lib/i18n/cliente";
import {
  cuando,
  describirTramo,
  estadoHorario,
  guardarVistas,
  leerVistas,
  respuestasSinVer,
  type OfficeHoursStatus,
  type OwnMessage,
} from "./tutorias";

/** How often the timetable and the messages are asked again (replies arrive without reloading). */
export const CADA_MS = 15_000;
const MAX = 500;

/** Who writes (#272): the student, «tú», or the family, «vosotros» (lib/i18n/README.md). */
export type Trato = "alumno" | "familia";

export type Tutorias = {
  horario: OfficeHoursStatus | null;
  mensajes: OwnMessage[] | null;
  fallo: "sesion" | "red" | null;
  /** Replies this browser has not shown yet (for the dot on the student's link). */
  sinVer: number[];
  /** Replies that were new when they were shown: Kodee «enamorado-2» next to them. */
  destacadas: ReadonlySet<number>;
  /** The panel is on screen (or not): what it shows counts as seen. */
  mostrar: (si: boolean) => void;
  enviar: (texto: string) => Promise<{ ok: true } | { ok: false; error: string }>;
};

/**
 * Office hours and own messages (#200), from GET /api/tutorias/horario and /mensajes, asked
 * again every 15 s while the tab is visible. `siempreVisible`: the family's page, where the
 * messages are always on screen.
 */
export function useTutorias(siempreVisible = false, trato: Trato = "alumno"): Tutorias {
  const { t } = useIdioma();
  const [horario, setHorario] = useState<OfficeHoursStatus | null>(null);
  const [mensajes, setMensajes] = useState<OwnMessage[] | null>(null);
  const [fallo, setFallo] = useState<Tutorias["fallo"]>(null);
  const [sinVer, setSinVer] = useState<number[]>([]);
  const [destacadas, setDestacadas] = useState<ReadonlySet<number>>(new Set());
  const [ronda, setRonda] = useState(0);
  const mostrando = useRef(siempreVisible);
  // Replies already reported as seen to the server (#346), so each one is sent once.
  const avisadas = useRef(new Set<number>());

  /** The replies on screen that the server doesn't have as seen yet: the teacher's double tick (#346). */
  function avisarVistas(lista: readonly OwnMessage[] | null) {
    const ids = (lista ?? []).filter((m) => m.reply !== null && m.replyReadAt === null && !avisadas.current.has(m.id)).map((m) => m.id);
    if (ids.length === 0) return;
    for (const id of ids) avisadas.current.add(id);
    void fetch("/api/tutorias/mensajes", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ vistos: ids }),
    }).catch(() => {
      for (const id of ids) avisadas.current.delete(id); // next time
    });
  }

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function load() {
      clearTimeout(timer);
      if (document.visibilityState === "visible") {
        try {
          const [h, m] = await Promise.all([
            fetch("/api/tutorias/horario", { cache: "no-store" }),
            fetch("/api/tutorias/mensajes", { cache: "no-store" }),
          ]);
          if (m.status === 401) {
            if (!cancelled) setFallo("sesion");
          } else if (!h.ok || !m.ok) {
            if (!cancelled) setFallo("red");
          } else {
            const nuevoHorario = (await h.json()) as OfficeHoursStatus;
            const { messages } = (await m.json()) as { messages: OwnMessage[] };
            if (cancelled) return;
            setHorario(nuevoHorario);
            setMensajes(messages);
            setFallo(null);
            if (mostrando.current) avisarVistas(messages);
            const pendientes = respuestasSinVer(messages, leerVistas());
            if (mostrando.current && pendientes.length > 0) {
              guardarVistas([...leerVistas(), ...pendientes]);
              setDestacadas((prev) => new Set([...prev, ...pendientes]));
              setSinVer([]);
            } else {
              setSinVer(pendientes);
            }
          }
        } catch {
          if (!cancelled) setFallo("red");
        }
      }
      if (!cancelled) timer = setTimeout(load, CADA_MS);
    }

    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    void load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [ronda]);

  function mostrar(si: boolean) {
    mostrando.current = si;
    if (si) avisarVistas(mensajes);
    if (si && sinVer.length > 0) {
      guardarVistas([...leerVistas(), ...sinVer]);
      setDestacadas((prev) => new Set([...prev, ...sinVer]));
      setSinVer([]);
    }
  }

  async function enviar(texto: string): ReturnType<Tutorias["enviar"]> {
    try {
      const res = await fetch("/api/tutorias/mensajes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ body: texto }),
      });
      setRonda((n) => n + 1); // the new message, or the timetable that has just closed (409)
      if (res.ok) return { ok: true };
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      return { ok: false, error: data?.error ?? t(`familia.chat.${trato}.noEnviado`) };
    } catch {
      return { ok: false, error: t(`familia.chat.${trato}.sinConexion`) };
    }
  }

  return { horario, mensajes, fallo, sinVer, destacadas, mostrar, enviar };
}

/**
 * «Escribir al profe» (#200), as a chat (#238): the timetable on top, then the conversation —
 * the student's or the family's messages on the right and the teacher's replies on the left —
 * and the box to write at the bottom (only within office hours). Messages and replies are plain
 * text: React escapes them (never dangerouslySetInnerHTML).
 * `llenar`: it fills the height of its parent (the student's side panel); if not, the
 * conversation has a height of its own and scrolls (the family's page).
 */
export function PanelEscribir({
  quien,
  tutorias,
  aviso,
  llenar = false,
  trato = "alumno",
}: {
  quien: string;
  tutorias: Tutorias;
  aviso?: string;
  llenar?: boolean;
  trato?: Trato;
}) {
  const { horario, mensajes, fallo, destacadas } = tutorias;
  const { t, idioma } = useIdioma();
  // The texts that depend on who writes: «tú» for the student, «vosotros» for the family.
  const persona = (clave: "yo" | "mensajes" | "vacio" | "escribesComo" | "contestado" | "escribeMensaje") => t(`familia.chat.${trato}.${clave}`);
  const id = useId();
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enviado, setEnviado] = useState(false);
  const campo = useRef<HTMLTextAreaElement>(null);

  async function enviar() {
    if (enviando) return;
    if (!texto.trim()) {
      setError(persona("escribeMensaje"));
      campo.current?.focus();
      return;
    }
    setEnviando(true);
    setError(null);
    const result = await tutorias.enviar(texto.trim());
    setEnviando(false);
    if (result.ok) {
      setTexto("");
      setEnviado(true);
    } else {
      setError(result.error);
    }
    // Like in the Tutor: the focus stays in the box, ready for the next one.
    campo.current?.focus();
  }

  if (fallo === "sesion") {
    return (
      <p role="alert" className="rounded-lg bg-amber-50 p-3 text-amber-950 ring-1 ring-amber-300">
        {t("familia.chat.hayQueEntrar")}
      </p>
    );
  }
  if (!horario || !mensajes) {
    return <p className="text-zinc-600">{fallo === "red" ? t("familia.chat.noCarga") : t("comun.cargando")}</p>;
  }

  const estado = estadoHorario(horario, t, idioma);
  const nuevas = mensajes.filter((m) => destacadas.has(m.id));
  // Oldest first, like any chat: each message, and the teacher's reply right after it.
  const burbujas: Burbuja[] = mensajes.flatMap((m) => [
    {
      key: `m${m.id}`,
      mia: true,
      quien: persona("yo"),
      text: m.body,
      pie: cuando(m.createdAt, idioma, horario.timeZone),
      estado: { leido: m.readAt !== null, texto: m.readAt ? t("familia.chat.leido") : t("familia.chat.estadoEnviado") },
    },
    ...(m.reply !== null
      ? [
          {
            key: `r${m.id}`,
            mia: false,
            quien: t("familia.chat.elProfe"),
            text: m.reply,
            pie: (
              <>
                {t("familia.chat.elProfe")}
                {m.repliedAt ? ` · ${cuando(m.repliedAt, idioma, horario.timeZone)}` : ""}
                {destacadas.has(m.id) && (
                  <span className="ml-1.5 rounded bg-sky-700 px-1.5 py-0.5 text-[11px] font-semibold text-white">{t("familia.chat.nueva")}</span>
                )}
              </>
            ),
          },
        ]
      : []),
  ]);

  return (
    // Two columns when there is room (#352): the timetable and the notices on the left, the chat on
    // the right. It depends on the panel's own width (a container query), so the family's page and the
    // student's panel each split when they are wide enough; on a phone, one column, as before.
    <div className={`@container ${llenar ? "h-full min-h-0" : ""}`}>
    <div
      className={`flex flex-col gap-3 @xl:grid @xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] @xl:gap-5 ${llenar ? "h-full min-h-0" : "@xl:items-start"}`}
    >
      <div className="flex flex-col gap-3">
      {/* The timetable: open now, or when it opens next. */}
      <div className={`${HUECO} flex flex-col gap-1 p-3`}>
        <p className="flex items-center gap-2 font-semibold">
          <span
            aria-hidden
            className={`size-2.5 shrink-0 rounded-full ${estado.abierto ? "bg-emerald-500" : "bg-zinc-400"}`}
          />
          {estado.texto}
        </p>
        {horario.slots.length > 0 && (
          <p className="text-sm text-zinc-700">
            {t("familia.chat.horario", { tramos: horario.slots.map((slot) => describirTramo(slot, t, idioma)).join(", ") })}
          </p>
        )}
      </div>

      {nuevas.length > 0 && (
        <p className="flex items-center gap-3 rounded-lg bg-sky-50 p-2.5 text-sm font-semibold text-sky-950 ring-1 ring-sky-200">
          <Kodee pose="enamorado-2" size="sm" className="-my-2" />
          {nuevas.length === 1 ? persona("contestado") : t(`familia.chat.${trato}.contestadoN`, { n: nuevas.length })}
        </p>
      )}
      </div>

      <div className={`flex flex-col gap-3 ${llenar ? "min-h-0 flex-1 @xl:h-full" : ""}`}>
      <h3 className="sr-only">{persona("mensajes")}</h3>
      <ChatLog
        burbujas={burbujas}
        vacio={persona("vacio")}
        className={llenar ? "min-h-40 flex-1 py-1" : "max-h-[28rem] min-h-40 py-1"}
      />

      {estado.abierto ? (
        <ChatCaja
          ref={campo}
          id={`${id}-mensaje`}
          etiqueta={t("familia.chat.etiqueta")}
          value={texto}
          onChange={(value) => {
            setTexto(value);
            setEnviado(false);
            if (error) setError(null);
          }}
          onSend={() => void enviar()}
          maxLength={MAX}
          enviando={enviando}
          error={error}
          antes={
            <>
              {/* With a family cookie and a student's in the same browser, the family writes (API): say it. */}
              <p className="text-sm text-zinc-700">
                {persona("escribesComo")} <strong className="font-semibold text-zinc-950">{quien}</strong>
              </p>
              {aviso && <p className="text-sm text-amber-800">{aviso}</p>}
            </>
          }
          estado={enviado && <span className="text-emerald-800">{t("familia.chat.enviado")}</span>}
        />
      ) : (
        <p className={`${HUECO} p-3 text-sm text-zinc-700`}>
          {t("familia.chat.cerrado")}
          {error && (
            <span role="alert" className="mt-2 block font-medium text-red-800">
              {error}
            </span>
          )}
        </p>
      )}
      </div>
    </div>
    </div>
  );
}

/** For the family's page: the panel with its own data, always on screen. */
export function EscribirAlProfe({ quien }: { quien: string }) {
  const tutorias = useTutorias(true, "familia");
  return <PanelEscribir quien={quien} tutorias={tutorias} trato="familia" />;
}
