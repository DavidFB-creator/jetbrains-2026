"use client";

import { useRef, useState } from "react";
import { noteSession } from "@/components/profesor/sesion";
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, CAMPO, FOCO, ISLA } from "@/components/ui/estilos";
import { pizarraPng } from "./dibujar";
import type { Stroke } from "./trazos";

/** The diary's limit for the sentence (lib/diario/diario.ts, MAX_TEXT). */
export const MAX_FRASE = 200;

export type EntradaEnviada = { id: number; text: string; createdAt: string; imageUrl: string };

const fecha = (iso: string) => new Date(iso).toLocaleDateString("es-ES", { day: "numeric", month: "long" });

async function comoDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function mensajeDeError(res: Response, reserva: string): Promise<string> {
  try {
    const body = (await res.json()) as { error?: unknown };
    return typeof body.error === "string" ? body.error : reserva;
  } catch {
    return reserva;
  }
}

/**
 * «Al diario de las familias» (#216): sends today's whiteboard (the same PNG as «Descargar PNG»)
 * with one sentence of what was learnt, and lists what has been sent, with «Borrar». Every family
 * sees it in /familia; it never names any student.
 */
export function EnviarAlDiario({ strokes }: { strokes: readonly Stroke[] }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [vista, setVista] = useState<string | null>(null);
  const [frase, setFrase] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState("");
  const [entradas, setEntradas] = useState<EntradaEnviada[] | null>(null);
  const [borrarId, setBorrarId] = useState<number | null>(null);

  async function cargar() {
    try {
      const res = await fetch("/api/clase/diario", { cache: "no-store" });
      noteSession(res);
      if (res.ok) setEntradas(((await res.json()) as { entries: EntradaEnviada[] }).entries);
    } catch {
      // The list is a help: without it, sending still works.
    }
  }

  async function abrir() {
    setError(null);
    setAviso("");
    setBorrarId(null);
    const blob = strokes.length > 0 ? await pizarraPng(strokes) : null;
    setVista(blob ? await comoDataUrl(blob) : null);
    dialogo.current?.showModal();
    void cargar();
  }

  async function enviar() {
    if (!vista || !frase.trim()) return;
    setEnviando(true);
    setError(null);
    try {
      const res = await fetch("/api/clase/diario", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: frase, image: vista }),
      });
      noteSession(res);
      if (!res.ok) {
        setError(await mensajeDeError(res, "No se ha podido enviar al diario."));
        return;
      }
      setFrase("");
      setAviso("Enviado al diario de las familias.");
      void cargar();
    } catch {
      setError("No hay conexión con el servidor. Inténtalo otra vez.");
    } finally {
      setEnviando(false);
    }
  }

  async function borrar(id: number) {
    setError(null);
    try {
      const res = await fetch(`/api/clase/diario/${id}`, { method: "DELETE" });
      noteSession(res);
      if (!res.ok) {
        setError(await mensajeDeError(res, "No se ha podido borrar la entrada."));
        return;
      }
      setBorrarId(null);
      setAviso("Entrada borrada: las familias ya no la ven.");
      void cargar();
    } catch {
      setError("No hay conexión con el servidor. Inténtalo otra vez.");
    }
  }

  return (
    <>
      <button type="button" onClick={() => void abrir()} className={`${BOTON_SECUNDARIO} h-10 px-3 text-sm`}>
        Al diario de las familias
      </button>
      <dialog
        ref={dialogo}
        aria-labelledby="diario-titulo"
        className={`${ISLA} m-auto max-h-[90dvh] w-[min(40rem,calc(100vw-2rem))] overflow-y-auto p-5 text-zinc-900 backdrop:bg-zinc-950/50 dark:text-zinc-100`}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="diario-titulo" className="text-lg font-bold">
              Enviar al diario de las familias
            </h2>
            <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
              Todas las familias lo verán, con la fecha de hoy. No sale ningún nombre de alumno.
            </p>
          </div>
          <button type="button" onClick={() => dialogo.current?.close()} className={`${BOTON_SECUNDARIO} px-3 py-1.5 text-sm`}>
            Cerrar
          </button>
        </div>

        {vista ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={vista} alt="Vista previa de la pizarra que se enviará" className="mt-4 w-full rounded-lg ring-1 ring-zinc-300 dark:ring-white/10" />
        ) : (
          <p className="mt-4 rounded-lg bg-zinc-100 p-4 text-zinc-700 dark:bg-white/[0.06] dark:text-zinc-300">
            La pizarra está vacía: dibuja algo antes de enviarlo.
          </p>
        )}

        <form
          className="mt-4 flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void enviar();
          }}
        >
          <label htmlFor="diario-frase" className="font-semibold">
            ¿Qué habéis aprendido hoy?
          </label>
          <textarea
            id="diario-frase"
            value={frase}
            maxLength={MAX_FRASE}
            rows={2}
            required
            placeholder="Hoy hemos aprendido a contar con range"
            onChange={(e) => setFrase(e.target.value)}
            aria-describedby="diario-cuenta"
            className={`${CAMPO} text-base`}
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p id="diario-cuenta" className="text-sm text-zinc-600 dark:text-zinc-400">
              {frase.length} / {MAX_FRASE}
            </p>
            <button type="submit" disabled={enviando || !vista || !frase.trim()} className={`${BOTON_PRIMARIO} px-4 py-2`}>
              {enviando ? "Enviando…" : "Enviar al diario"}
            </button>
          </div>
          {error && (
            <p role="alert" className="text-sm font-semibold text-red-700 dark:text-red-400">
              {error}
            </p>
          )}
          <p role="status" className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">
            {aviso}
          </p>
        </form>

        <section aria-labelledby="diario-enviadas" className="mt-4 border-t border-zinc-200 pt-4 dark:border-white/[0.07]">
          <h3 id="diario-enviadas" className="font-bold">
            Ya enviadas
          </h3>
          {entradas === null ? (
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">Cargando…</p>
          ) : entradas.length === 0 ? (
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">Todavía no has enviado nada al diario.</p>
          ) : (
            <ul className="mt-2 flex flex-col gap-3">
              {entradas.map((e) => (
                <li key={e.id} className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={e.imageUrl} alt="" className="h-12 w-[5.3rem] shrink-0 rounded-md object-cover ring-1 ring-zinc-300 dark:ring-white/10" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{e.text}</p>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400">{fecha(e.createdAt)}</p>
                  </div>
                  {borrarId === e.id ? (
                    <span className="flex shrink-0 gap-1">
                      <button type="button" onClick={() => void borrar(e.id)} className={`rounded-lg bg-red-700 px-3 py-1.5 text-sm font-semibold text-white hover:bg-red-800 ${FOCO}`}>
                        Sí, borrar
                      </button>
                      <button type="button" onClick={() => setBorrarId(null)} className={`${BOTON_SECUNDARIO} px-3 py-1.5 text-sm`}>
                        No
                      </button>
                    </span>
                  ) : (
                    <button type="button" onClick={() => setBorrarId(e.id)} className={`${BOTON_SECUNDARIO} shrink-0 px-3 py-1.5 text-sm`}>
                      Borrar<span className="sr-only"> «{e.text}»</span>
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </dialog>
    </>
  );
}
