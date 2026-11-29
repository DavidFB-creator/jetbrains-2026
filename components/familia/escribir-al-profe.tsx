"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChatCaja, ChatLog, type Burbuja } from "@/components/ui/chat";
import { HUECO } from "@/components/ui/estilos";
import { Kodee } from "@/components/ui/kodee";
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
export function useTutorias(siempreVisible = false): Tutorias {
  const [horario, setHorario] = useState<OfficeHoursStatus | null>(null);
  const [mensajes, setMensajes] = useState<OwnMessage[] | null>(null);
  const [fallo, setFallo] = useState<Tutorias["fallo"]>(null);
  const [sinVer, setSinVer] = useState<number[]>([]);
  const [destacadas, setDestacadas] = useState<ReadonlySet<number>>(new Set());
  const [ronda, setRonda] = useState(0);
  const mostrando = useRef(siempreVisible);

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
      return { ok: false, error: data?.error ?? "No se ha podido enviar. Prueba otra vez." };
    } catch {
      return { ok: false, error: "No se ha podido conectar con el servidor. Prueba otra vez." };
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
}: {
  quien: string;
  tutorias: Tutorias;
  aviso?: string;
  llenar?: boolean;
}) {
  const { horario, mensajes, fallo, destacadas } = tutorias;
  const id = useId();
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enviado, setEnviado] = useState(false);
  const campo = useRef<HTMLTextAreaElement>(null);

  async function enviar() {
    if (enviando) return;
    if (!texto.trim()) {
      setError("Escribe el mensaje.");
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
      <p role="alert" className="rounded-lg bg-amber-50 p-3 text-amber-950 ring-1 ring-amber-300 dark:bg-amber-400/10 dark:text-amber-100 dark:ring-amber-400/30">
        Hace falta volver a entrar para escribir al profe.
      </p>
    );
  }
  if (!horario || !mensajes) {
    return <p className="text-zinc-600 dark:text-zinc-400">{fallo === "red" ? "No se ha podido cargar. Lo vuelvo a intentar…" : "Cargando…"}</p>;
  }

  const estado = estadoHorario(horario);
  const nuevas = mensajes.filter((m) => destacadas.has(m.id));
  // Oldest first, like any chat: each message, and the teacher's reply right after it.
  const burbujas: Burbuja[] = mensajes.flatMap((m) => [
    { key: `m${m.id}`, mia: true, quien: "Tú", text: m.body, pie: `${cuando(m.createdAt, horario.timeZone)} · ${m.readAt ? "Leído" : "Sin leer"}` },
    ...(m.reply !== null
      ? [
          {
            key: `r${m.id}`,
            mia: false,
            quien: "El profe",
            text: m.reply,
            pie: (
              <>
                El profe{m.repliedAt ? ` · ${cuando(m.repliedAt, horario.timeZone)}` : ""}
                {destacadas.has(m.id) && (
                  <span className="ml-1.5 rounded bg-sky-700 px-1.5 py-0.5 text-[11px] font-semibold text-white dark:bg-sky-400 dark:text-zinc-950">Nueva</span>
                )}
              </>
            ),
          },
        ]
      : []),
  ]);

  return (
    <div className={`flex flex-col gap-3 ${llenar ? "h-full min-h-0" : ""}`}>
      {/* The timetable: open now, or when it opens next. */}
      <div className={`${HUECO} flex flex-col gap-1 p-3`}>
        <p className="flex items-center gap-2 font-semibold">
          <span
            aria-hidden
            className={`size-2.5 shrink-0 rounded-full ${estado.abierto ? "bg-emerald-500" : "bg-zinc-400 dark:bg-zinc-500"}`}
          />
          {estado.texto}
        </p>
        {horario.slots.length > 0 && (
          <p className="text-sm text-zinc-700 dark:text-zinc-300">
            Horario de tutorías: {horario.slots.map(describirTramo).join(", ")}.
          </p>
        )}
      </div>

      {nuevas.length > 0 && (
        <p className="flex items-center gap-3 rounded-lg bg-sky-50 p-2.5 text-sm font-semibold text-sky-950 ring-1 ring-sky-200 dark:bg-sky-400/10 dark:text-sky-100 dark:ring-sky-400/30">
          <Kodee pose="enamorado-2" size="sm" className="-my-2" />
          {nuevas.length === 1 ? "El profe te ha contestado." : `El profe te ha contestado ${nuevas.length} mensajes.`}
        </p>
      )}

      <h3 className="sr-only">Tus mensajes con el profe</h3>
      <ChatLog
        burbujas={burbujas}
        vacio="Todavía no has escrito ningún mensaje."
        className={llenar ? "min-h-40 flex-1 py-1" : "max-h-[28rem] min-h-40 py-1"}
      />

      {estado.abierto ? (
        <ChatCaja
          ref={campo}
          id={`${id}-mensaje`}
          etiqueta="Mensaje para el profe"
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
              <p className="text-sm text-zinc-700 dark:text-zinc-300">
                Escribes como: <strong className="font-semibold text-zinc-950 dark:text-zinc-50">{quien}</strong>
              </p>
              {aviso && <p className="text-sm text-amber-800 dark:text-amber-300">{aviso}</p>}
            </>
          }
          estado={enviado && <span className="text-emerald-800 dark:text-emerald-300">¡Enviado! Lo leerá en su horario.</span>}
        />
      ) : (
        <p className={`${HUECO} p-3 text-sm text-zinc-700 dark:text-zinc-300`}>
          Ahora no se pueden mandar mensajes: el profe los atiende en su horario de tutorías.
          {error && (
            <span role="alert" className="mt-2 block font-medium text-red-800 dark:text-red-300">
              {error}
            </span>
          )}
        </p>
      )}
    </div>
  );
}

/** For the family's page: the panel with its own data, always on screen. */
export function EscribirAlProfe({ quien }: { quien: string }) {
  const tutorias = useTutorias(true);
  return <PanelEscribir quien={quien} tutorias={tutorias} />;
}
