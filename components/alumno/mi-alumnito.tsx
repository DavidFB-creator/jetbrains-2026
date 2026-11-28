"use client";

import { createContext, useContext, useId, useReducer, useRef, useState, type ReactNode, type RefObject } from "react";
import { Alumnito } from "@/components/ui/alumnito";
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, FOCO, FOCO_SOBRE_BARRA } from "@/components/ui/estilos";
import { describirApariencia, type Apariencia } from "@/lib/alumnitos/apariencia";
import { ANTENAS, COLORES, OBJETOS, OJOS, RANURAS, type Ranura } from "@/lib/alumnitos/catalogo";
import { hayCambios, probador, probadorInicial, type AccionProbador } from "./probador";

type Contexto = {
  apariencia: Apariencia;
  elegido: boolean;
  abrir: (origen: HTMLElement | null) => void;
  saltar: () => Promise<void>;
  /** The button in the bar: the focus goes back to it when the panel closes. */
  boton: RefObject<HTMLButtonElement | null>;
};

const Ctx = createContext<Contexto | null>(null);
const useMiAlumnito = () => {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("Fuera de <MiAlumnito>");
  return ctx;
};

const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const NOMBRE_RANURA: Record<Ranura, { titulo: string; vacia: string }> = {
  sombrero: { titulo: "Sombrero", vacia: "Todavía no hay sombreros para elegir." },
  traje: { titulo: "Traje", vacia: "Todavía no hay trajes para elegir." },
  zapatos: { titulo: "Zapatos", vacia: "Todavía no hay zapatos para elegir." },
};

async function guardar(apariencia: Apariencia): Promise<Apariencia> {
  const res = await fetch("/api/alumno/apariencia", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ appearance: apariencia }),
  });
  const data = (await res.json().catch(() => null)) as { appearance?: Apariencia; error?: string } | null;
  if (!res.ok || !data?.appearance) throw new Error(data?.error ?? "No se ha podido guardar tu alumnito. Prueba otra vez.");
  return data.appearance;
}

/**
 * «Mi alumnito» (#221): the student's own character (#214), and the panel to choose and dress
 * it. Wraps the student's title bar: the button (BotonAlumnito) and the first-time invitation
 * (InvitacionAlumnito) open the same panel. Everything is free from the start: nothing is
 * earned or unlocked, and nothing is compared with anyone.
 */
export function MiAlumnito({ inicial, elegido: elegidoAlEntrar, children }: { inicial: Apariencia; elegido: boolean; children: ReactNode }) {
  const [estado, dispatch] = useReducer(probador, inicial, probadorInicial);
  const [elegido, setElegido] = useState(elegidoAlEntrar);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dialogo = useRef<HTMLDialogElement>(null);
  const origen = useRef<HTMLElement | null>(null);
  const boton = useRef<HTMLButtonElement | null>(null);
  const tituloId = useId();

  function abrir(desde: HTMLElement | null) {
    origen.current = desde;
    setError(null);
    dialogo.current?.showModal();
  }

  function alCerrar() {
    // Closing without saving (Cancelar, Esc, ✕): nothing is kept.
    dispatch({ type: "cancelar" });
    // Back to the button that opened it; if it is gone (the invitation), to the one in the bar.
    const vuelta = origen.current?.isConnected ? origen.current : boton.current;
    requestAnimationFrame(() => vuelta?.focus());
  }

  async function onGuardar() {
    setGuardando(true);
    setError(null);
    try {
      const guardada = await guardar(estado.borrador);
      dispatch({ type: "guardada", apariencia: guardada });
      setElegido(true);
      dialogo.current?.close();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGuardando(false);
    }
  }

  async function saltar() {
    // «Ahora no»: keeps the one it already has, so the invitation doesn't come back.
    setElegido(true);
    try {
      await guardar(estado.guardada);
    } catch {
      // It will ask again next time: nothing else changes.
    }
  }

  const contexto: Contexto = { apariencia: estado.guardada, elegido, abrir, saltar, boton };

  return (
    <Ctx.Provider value={contexto}>
      {children}
      <dialog
        ref={dialogo}
        aria-labelledby={tituloId}
        onClose={alCerrar}
        className="m-0 ml-auto h-dvh max-h-none w-full max-w-none border-l border-zinc-300/70 bg-[#eceef2] p-0 text-zinc-900 backdrop:bg-zinc-950/50 sm:w-[32rem] dark:border-white/[0.07] dark:bg-[#131417] dark:text-zinc-100"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between gap-3 border-b border-zinc-300/70 bg-white px-4 py-3 dark:border-white/[0.07] dark:bg-[#1b1c20]">
            <h2 id={tituloId} className="text-lg font-bold">
              Mi alumnito
            </h2>
            <form method="dialog">
              <button className={`${BOTON_SECUNDARIO} px-3 py-1.5 text-sm`} aria-label="Cerrar sin guardar">
                Cerrar
              </button>
            </form>
          </div>

          <div className="flex-1 overflow-y-auto">
            {/* The preview: big, with its description (it changes as the student tries things on). */}
            <div className="flex flex-col items-center gap-2 border-b border-zinc-300/70 bg-white px-4 py-5 dark:border-white/[0.07] dark:bg-[#1b1c20]">
              <Alumnito apariencia={estado.borrador} size="lg" etiqueta className="max-sm:size-36" />
              <p aria-live="polite" className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
                {describirApariencia(estado.borrador)}
              </p>
            </div>

            <div className="flex flex-col gap-5 p-4">
              <Grupo legend="Color">
                {COLORES.map((c) => (
                  <Opcion
                    key={c.id}
                    pulsada={estado.borrador.color === c.id}
                    nombre={`Color ${c.nombre}`}
                    onClick={() => dispatch({ type: "color", valor: c.id })}
                    redonda
                  >
                    <span
                      aria-hidden
                      className="size-7 rounded-full"
                      style={{ background: c.cuerpo, boxShadow: `inset 0 0 0 3px ${c.borde}` }}
                    />
                  </Opcion>
                ))}
              </Grupo>

              <Grupo legend="Ojos">
                {OJOS.map((o) => (
                  <Muestra
                    key={o.id}
                    nombre={mayuscula(o.nombre)}
                    pulsada={estado.borrador.ojos === o.id}
                    apariencia={{ ...estado.borrador, ojos: o.id }}
                    accion={{ type: "ojos", valor: o.id }}
                    dispatch={dispatch}
                  />
                ))}
              </Grupo>

              <Grupo legend="Antena">
                {ANTENAS.map((a) => (
                  <Muestra
                    key={a.id}
                    nombre={mayuscula(a.nombre)}
                    pulsada={estado.borrador.antena === a.id}
                    apariencia={{ ...estado.borrador, antena: a.id }}
                    accion={{ type: "antena", valor: a.id }}
                    dispatch={dispatch}
                  />
                ))}
              </Grupo>

              {RANURAS.map((ranura) => (
                <Grupo key={ranura} legend={NOMBRE_RANURA[ranura].titulo}>
                  <Opcion
                    pulsada={estado.borrador[ranura] === null}
                    nombre={`${NOMBRE_RANURA[ranura].titulo}: ninguno`}
                    onClick={() => dispatch({ type: "objeto", ranura, id: null })}
                  >
                    <span className="px-1 text-sm font-semibold">Ninguno</span>
                  </Opcion>
                  {OBJETOS[ranura].map((objeto) => (
                    <Muestra
                      key={objeto.id}
                      nombre={mayuscula(objeto.nombre)}
                      pulsada={estado.borrador[ranura] === objeto.id}
                      apariencia={{ ...estado.borrador, [ranura]: objeto.id }}
                      accion={{ type: "objeto", ranura, id: objeto.id }}
                      dispatch={dispatch}
                    />
                  ))}
                  {OBJETOS[ranura].length === 0 && (
                    <p className="basis-full text-sm text-zinc-600 dark:text-zinc-400">{NOMBRE_RANURA[ranura].vacia}</p>
                  )}
                </Grupo>
              ))}

              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                Todo se puede elegir desde el principio, y cambiarlo cuando quieras.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2 border-t border-zinc-300/70 bg-white px-4 py-3 dark:border-white/[0.07] dark:bg-[#1b1c20]">
            {error && (
              <p role="alert" className="text-sm font-medium text-red-700 dark:text-red-400">
                {error}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <form method="dialog">
                <button className={`${BOTON_SECUNDARIO} px-4 py-2`}>Cancelar</button>
              </form>
              <button
                type="button"
                onClick={() => void onGuardar()}
                disabled={guardando}
                className={`${BOTON_PRIMARIO} px-4 py-2`}
              >
                {guardando ? "Guardando…" : hayCambios(estado) ? "Guardar" : "Guardar así"}
              </button>
            </div>
          </div>
        </div>
      </dialog>
    </Ctx.Provider>
  );
}

/** The alumnito next to «Hola, …» in the student's title bar: opens «Mi alumnito». */
export function BotonAlumnito() {
  const { apariencia, abrir, boton } = useMiAlumnito();
  return (
    <button
      ref={boton}
      type="button"
      aria-haspopup="dialog"
      aria-label={`Mi alumnito: ${describirApariencia(apariencia)}. Cambiarlo`}
      title="Mi alumnito"
      onClick={(e) => abrir(e.currentTarget)}
      className={`grid size-9 shrink-0 place-items-center rounded-lg hover:bg-white/10 ${FOCO_SOBRE_BARRA}`}
    >
      <Alumnito apariencia={apariencia} size="sm" className="size-8" />
    </button>
  );
}

/** The first time (nothing chosen yet): a quiet invitation under the bar, which can be skipped. */
export function InvitacionAlumnito() {
  const { apariencia, elegido, abrir, saltar } = useMiAlumnito();
  if (elegido) return null;
  return (
    <div className="border-b border-violet-200 bg-violet-50 text-violet-950 dark:border-violet-400/20 dark:bg-violet-400/10 dark:text-violet-100">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 sm:px-6">
        <Alumnito apariencia={apariencia} size="sm" className="size-8" />
        <p className="flex-1 text-sm">
          <span className="font-semibold">Elige tu alumnito:</span> el personaje que te acompaña en clase.
        </p>
        <button
          type="button"
          onClick={(e) => abrir(e.currentTarget)}
          className={`rounded-md text-sm font-semibold text-violet-800 underline underline-offset-4 hover:text-violet-950 dark:text-violet-300 dark:hover:text-white ${FOCO}`}
        >
          Elegir mi alumnito
        </button>
        <button
          type="button"
          onClick={() => void saltar()}
          className={`rounded-md text-sm text-violet-900/80 hover:text-violet-950 dark:text-violet-200/80 dark:hover:text-white ${FOCO}`}
        >
          Ahora no
        </button>
      </div>
    </div>
  );
}

function Grupo({ legend, children }: { legend: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-bold">{legend}</legend>
      <div className="flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

const PULSADA =
  "aria-pressed:border-sky-700 aria-pressed:bg-sky-50 aria-pressed:ring-2 aria-pressed:ring-sky-700 dark:aria-pressed:border-sky-400 dark:aria-pressed:bg-sky-400/10 dark:aria-pressed:ring-sky-400";

/** An option: a real button, with its name and aria-pressed. */
function Opcion({ pulsada, nombre, onClick, redonda = false, children }: {
  pulsada: boolean;
  nombre: string;
  onClick: () => void;
  redonda?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pulsada}
      aria-label={nombre}
      title={nombre}
      onClick={onClick}
      className={`grid min-h-11 min-w-11 place-items-center border border-zinc-300 bg-white hover:bg-zinc-50 dark:border-white/10 dark:bg-[#1b1c20] dark:hover:bg-white/[0.06] ${redonda ? "rounded-full" : "rounded-lg px-2"} ${PULSADA} ${FOCO}`}
    >
      {children}
    </button>
  );
}

/** An option shown on the alumnito itself, with its name underneath. */
function Muestra({ nombre, pulsada, apariencia, accion, dispatch }: {
  nombre: string;
  pulsada: boolean;
  apariencia: Apariencia;
  accion: AccionProbador;
  dispatch: (a: AccionProbador) => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pulsada}
      onClick={() => dispatch(accion)}
      className={`flex w-24 flex-col items-center gap-1 rounded-lg border border-zinc-300 bg-white px-1 py-2 hover:bg-zinc-50 dark:border-white/10 dark:bg-[#1b1c20] dark:hover:bg-white/[0.06] ${PULSADA} ${FOCO}`}
    >
      <Alumnito apariencia={apariencia} size="sm" className="size-12" />
      <span className="text-center text-xs leading-tight font-medium">{nombre}</span>
    </button>
  );
}
