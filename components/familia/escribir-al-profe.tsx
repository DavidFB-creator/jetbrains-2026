"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { BOTON_PRIMARIO, CAMPO, HUECO } from "@/components/ui/estilos";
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
 * «Escribir al profe» (#200): the timetable, who is writing, the form (only within office
 * hours) and the messages sent with their replies. Messages and replies are plain text: React
 * escapes them (never dangerouslySetInnerHTML).
 */
export function PanelEscribir({ quien, tutorias, aviso }: { quien: string; tutorias: Tutorias; aviso?: string }) {
  const { horario, mensajes, fallo, destacadas } = tutorias;
  const id = useId();
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enviado, setEnviado] = useState(false);
  const campo = useRef<HTMLTextAreaElement>(null);

  async function enviar(event: FormEvent) {
    event.preventDefault();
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
      campo.current?.focus();
    }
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
  return (
    <div className="flex flex-col gap-5">
      {/* The timetable: open now, or when it opens next. */}
      <div className={`${HUECO} flex flex-col gap-1.5 p-3`}>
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

      {estado.abierto ? (
        <form onSubmit={enviar} noValidate className="flex flex-col gap-2">
          {/* With a family cookie and a student's in the same browser, the family writes (API): say it. */}
          <p className="text-sm text-zinc-700 dark:text-zinc-300">
            Escribes como: <strong className="font-semibold text-zinc-950 dark:text-zinc-50">{quien}</strong>
          </p>
          {aviso && <p className="text-sm text-amber-800 dark:text-amber-300">{aviso}</p>}
          <label htmlFor={`${id}-mensaje`} className="text-sm font-semibold">
            Tu mensaje
          </label>
          <textarea
            ref={campo}
            id={`${id}-mensaje`}
            value={texto}
            maxLength={MAX}
            rows={4}
            onChange={(e) => {
              setTexto(e.target.value);
              setEnviado(false);
            }}
            aria-invalid={error !== null || undefined}
            aria-describedby={`${id}-cuenta${error ? ` ${id}-error` : ""}`}
            className={`${CAMPO} resize-y`}
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p id={`${id}-cuenta`} className="text-xs text-zinc-600 tabular-nums dark:text-zinc-400">
              {texto.length}/{MAX}
            </p>
            <button type="submit" aria-disabled={enviando || undefined} disabled={enviando} className={`${BOTON_PRIMARIO} px-4 py-2`}>
              {enviando ? "Enviando…" : "Enviar al profe"}
            </button>
          </div>
          {error && (
            <p id={`${id}-error`} role="alert" className="rounded-md bg-red-50 p-3 text-sm font-medium text-red-800 ring-1 ring-red-300 dark:bg-red-400/10 dark:text-red-300 dark:ring-red-400/30">
              {error}
            </p>
          )}
          <div role="status">
            {enviado && (
              <p className="flex items-center gap-3 rounded-lg bg-emerald-50 p-3 text-emerald-900 ring-1 ring-emerald-200 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/30">
                <Kodee pose="corazon" size="sm" />
                ¡Enviado! El profe lo leerá en su horario de tutorías.
              </p>
            )}
          </div>
        </form>
      ) : (
        <p className={`${HUECO} p-3 text-zinc-700 dark:text-zinc-300`}>
          Ahora no se pueden mandar mensajes: el profe los atiende en su horario de tutorías.
          {error && (
            <span role="alert" className="mt-2 block font-medium text-red-800 dark:text-red-300">
              {error}
            </span>
          )}
        </p>
      )}

      <div className="flex flex-col gap-3">
        <h3 className="text-base font-bold">Tus mensajes</h3>
        {nuevas.length > 0 && (
          <p className="flex items-center gap-3 rounded-lg bg-sky-50 p-3 font-semibold text-sky-950 ring-1 ring-sky-200 dark:bg-sky-400/10 dark:text-sky-100 dark:ring-sky-400/30">
            <Kodee pose="enamorado-2" size="sm" />
            {nuevas.length === 1 ? "El profe te ha contestado." : `El profe te ha contestado ${nuevas.length} mensajes.`}
          </p>
        )}
        {mensajes.length === 0 ? (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">Todavía no has escrito ningún mensaje.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {[...mensajes].reverse().map((m) => (
              <li key={m.id} className={`${HUECO} flex flex-col gap-2 p-3`}>
                <p className="break-words whitespace-pre-wrap">{m.body}</p>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  Enviado el {cuando(m.createdAt, horario.timeZone)} · {m.readAt ? "Leído" : "Sin leer"}
                </p>
                {m.reply !== null && (
                  <div className="rounded-md border-l-4 border-sky-600 bg-white p-3 dark:border-sky-400 dark:bg-[#1b1c20]">
                    <p className="flex flex-wrap items-center gap-2 text-xs font-semibold text-sky-800 dark:text-sky-300">
                      El profe ha contestado{m.repliedAt ? ` el ${cuando(m.repliedAt, horario.timeZone)}` : ""}
                      {destacadas.has(m.id) && (
                        <span className="rounded bg-sky-700 px-1.5 py-0.5 text-[11px] text-white dark:bg-sky-400 dark:text-zinc-950">Nueva</span>
                      )}
                    </p>
                    <p className="mt-1 break-words whitespace-pre-wrap">{m.reply}</p>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** For the family's page: the panel with its own data, always on screen. */
export function EscribirAlProfe({ quien }: { quien: string }) {
  const tutorias = useTutorias(true);
  return <PanelEscribir quien={quien} tutorias={tutorias} />;
}
