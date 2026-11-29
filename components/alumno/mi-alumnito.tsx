"use client";

import { BotonCerrar } from "@/components/ui/boton-cerrar";
import { Globo, marcarVisto, useUnaVez } from "@/components/ui/globo";
import { useT } from "@/lib/i18n/cliente";
import type { Clave, T } from "@/lib/i18n/tipos";
import { createContext, type ReactNode, type RefObject, useContext, useId, useReducer, useRef, useState, useSyncExternalStore } from "react";
import { Alumnito } from "@/components/ui/alumnito";
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, FOCO } from "@/components/ui/estilos";
import { IconoCheck } from "@/components/ui/iconos";
import type { Apariencia } from "@/lib/alumnitos/apariencia";
import { COLORES, COLORES_SECRETOS, OBJETOS, OBJETOS_SECRETOS, objetoDe, RANURAS, type Ranura } from "@/lib/alumnitos/catalogo";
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
export const useMiAlumnito = () => {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("Fuera de <MiAlumnito>");
  return ctx;
};

const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
// Keys of lib/i18n (#272).
const NOMBRE_RANURA: Record<Ranura, { titulo: Clave; vacia: Clave }> = {
  sombrero: { titulo: "alumno.alumnito.ranuras.sombrero.titulo", vacia: "alumno.alumnito.ranuras.sombrero.vacia" },
  cuello: { titulo: "alumno.alumnito.ranuras.cuello.titulo", vacia: "alumno.alumnito.ranuras.cuello.vacia" },
  zapatos: { titulo: "alumno.alumnito.ranuras.zapatos.titulo", vacia: "alumno.alumnito.ranuras.zapatos.vacia" },
  mano: { titulo: "alumno.alumnito.ranuras.mano.titulo", vacia: "alumno.alumnito.ranuras.mano.vacia" },
};

/** A colour's and an object's name in `t`'s language (#272): the catalogue's ids are keys. */
const nombreColor = (id: string, t: T) => t(`alumno.alumnito.colores.${id}` as Clave);
const nombreObjeto = (id: string, t: T) => t(`alumno.alumnito.objetos.${id}` as Clave);

/** «Kodee verde con gorra de béisbol, pajarita y botas de agua», for screen readers, in `t`'s language. */
function describir(a: Apariencia, t: T): string {
  const cosas = RANURAS.map((r) => objetoDe(r, a[r])).filter((o) => o !== undefined).map((o) => nombreObjeto(o.id, t));
  const base = t("alumno.alumnito.describir.base", { tono: nombreColor(a.color, t) });
  if (cosas.length === 0) return base;
  const lista = cosas.length === 1 ? cosas[0] : t("alumno.alumnito.describir.y", { antes: cosas.slice(0, -1).join(", "), ultimo: cosas.at(-1)! });
  return t("alumno.alumnito.describir.con", { base, lista });
}

const SECRETO_VISTO = "radar.alumnito.secreto-visto";
let secretoVistoEnEstaPagina = false;

/**
 * The first time María opens the panel, a short notice about the secret costume (#259): only once.
 * Remembered in this browser; if storage is not available, once per page.
 */
export function primeraVezSecreto(): boolean {
  if (secretoVistoEnEstaPagina) return false;
  secretoVistoEnEstaPagina = true;
  try {
    if (localStorage.getItem(SECRETO_VISTO)) return false;
    localStorage.setItem(SECRETO_VISTO, "1");
  } catch {
    // No storage (private mode, blocked): once per page is enough.
  }
  return true;
}

/** While the panel is open, the page behind doesn't scroll (#239). */
function bloquearScroll(si: boolean) {
  document.documentElement.style.overflow = si ? "hidden" : "";
}

async function guardar(apariencia: Apariencia): Promise<Apariencia> {
  const res = await fetch("/api/alumno/apariencia", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ appearance: apariencia }),
  });
  const data = (await res.json().catch(() => null)) as { appearance?: Apariencia; error?: string } | null;
  if (!res.ok || !data?.appearance) throw new Error(data?.error ?? "");
  return data.appearance;
}

/**
 * «Mi alumnito» (#221): the student's own character (#214), and the panel to choose and dress
 * it. Wraps the student's title bar: the button (BotonAlumnito) and the first-time invitation
 * (InvitacionAlumnito) open the same panel. Everything is free from the start: nothing is
 * earned or unlocked, and nothing is compared with anyone.
 */
export function MiAlumnito({ inicial, elegido: elegidoAlEntrar, secreto = false, children }: {
  inicial: Apariencia;
  elegido: boolean;
  /** The secret capybara costume (#259): only students called María get it. */
  secreto?: boolean;
  children: ReactNode;
}) {
  const t = useT();
  const [estado, dispatch] = useReducer(probador, inicial, probadorInicial);
  const [elegido, setElegido] = useState(elegidoAlEntrar);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [avisoSecreto, setAvisoSecreto] = useState(false);
  const dialogo = useRef<HTMLDialogElement>(null);
  const origen = useRef<HTMLElement | null>(null);
  const boton = useRef<HTMLButtonElement | null>(null);
  const tituloId = useId();

  function abrir(desde: HTMLElement | null) {
    marcarVisto(GLOBO_ALUMNITO);
    origen.current = desde;
    setError(null);
    setAvisoSecreto(secreto && primeraVezSecreto());
    bloquearScroll(true);
    dialogo.current?.showModal();
  }

  function alCerrar() {
    // Closing without saving (Cancelar, Esc, ✕): nothing is kept.
    dispatch({ type: "cancelar" });
    bloquearScroll(false);
    // Back to the button that opened it; if it is gone, to the one in the bar.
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
      setError((e as Error).message || t("alumno.api.apariencia.noGuarda"));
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
        className="m-0 ml-auto h-dvh max-h-none w-full max-w-none border-l border-zinc-300/70 bg-[#eceef2] p-0 text-zinc-900 backdrop:bg-zinc-950/50 sm:w-[44rem]"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between gap-3 border-b border-zinc-300/70 bg-white px-4 py-3">
            <h2 id={tituloId} className="text-lg font-bold">
              {t("alumno.alumnito.titulo")}
            </h2>
            <form method="dialog">
              {/* Closing without saving: nothing is kept (see alCerrar). */}
              <BotonCerrar etiqueta={t("alumno.cerrar")} />
            </form>
          </div>

          {/* #239: the preview stays in view while the options scroll. It is outside the scrolling
              area: a column on the left from 640 px, a strip on top (smaller) on a phone. */}
          <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
            <div className="flex shrink-0 items-center justify-center border-b border-zinc-300/70 bg-white px-4 py-2 sm:w-52 sm:border-r sm:border-b-0 sm:py-6">
              <Alumnito apariencia={estado.borrador} size="lg" etiqueta={describir(estado.borrador, t)} className="max-sm:size-20 sm:size-44" />
              {/* #257: what it wears is already in the drawing (and in its label). Only screen
                  readers hear the change when an option is picked. */}
              <p aria-live="polite" className="sr-only">
                {describir(estado.borrador, t)}
              </p>
            </div>

            <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain p-4">
              {avisoSecreto && (
                <p role="status" className="rounded-lg bg-amber-100 px-3 py-2 text-sm font-semibold text-amber-950">
                  <span aria-hidden>🐾 </span>{t("alumno.alumnito.secretoEncontrado")}
                </p>
              )}
              <Grupo legend={t("alumno.alumnito.color")} redondas>
                {COLORES.map((c) => (
                  <Opcion
                    key={c.id}
                    pulsada={estado.borrador.color === c.id}
                    nombre={t("alumno.alumnito.colorDe", { tono: nombreColor(c.id, t) })}
                    onClick={() => dispatch({ type: "color", valor: c.id })}
                  >
                    {/* Kodee has no outline: a thin ring keeps each swatch visible. 44 px: a finger's size (#301). */}
                    <span
                      aria-hidden
                      className="size-11 rounded-full ring-1 ring-black/15"
                      style={{ background: c.cuerpo }}
                    />
                  </Opcion>
                ))}
              </Grupo>

              {RANURAS.map((ranura) => (
                <Grupo key={ranura} legend={t(NOMBRE_RANURA[ranura].titulo)}>
                  {/* «Nada» first, the same size as the rest, with its own icon. */}
                  <Ficha
                    pulsada={estado.borrador[ranura] === null}
                    etiqueta={t("alumno.alumnito.ranuraNada", { ranura: t(NOMBRE_RANURA[ranura].titulo) })}
                    nombre={t("alumno.alumnito.nada")}
                    onClick={() => dispatch({ type: "objeto", ranura, id: null })}
                  >
                    <IconoNada className="size-10 text-zinc-500" />
                  </Ficha>
                  {OBJETOS[ranura].map((objeto) => (
                    <Muestra
                      key={objeto.id}
                      nombre={mayuscula(nombreObjeto(objeto.id, t))}
                      pulsada={estado.borrador[ranura] === objeto.id}
                      apariencia={{ ...estado.borrador, [ranura]: objeto.id }}
                      accion={{ type: "objeto", ranura, id: objeto.id }}
                      dispatch={dispatch}
                    />
                  ))}
                  {OBJETOS[ranura].length === 0 && (
                    <p className="basis-full text-sm text-zinc-600">{NOMBRE_RANURA[ranura].vacia}</p>
                  )}
                </Grupo>
              ))}

              {/* #259: the secret capybara costume, last, only for María. Nobody else gets a hint. */}
              {secreto && (
                <Grupo legend={<><span aria-hidden>🐾 </span>{t("alumno.alumnito.secreto")}</>}>
                  {COLORES_SECRETOS.map((c) => (
                    <Muestra
                      key={c.id}
                      nombre={t("alumno.alumnito.colorDe", { tono: nombreColor(c.id, t) })}
                      pulsada={estado.borrador.color === c.id}
                      apariencia={{ ...estado.borrador, color: c.id }}
                      accion={{ type: "color", valor: c.id }}
                      dispatch={dispatch}
                    />
                  ))}
                  {RANURAS.flatMap((ranura) =>
                    OBJETOS_SECRETOS[ranura].map((objeto) => (
                      <Muestra
                        key={objeto.id}
                        nombre={mayuscula(nombreObjeto(objeto.id, t))}
                        pulsada={estado.borrador[ranura] === objeto.id}
                        apariencia={{ ...estado.borrador, [ranura]: objeto.id }}
                        accion={{ type: "objeto", ranura, id: objeto.id }}
                        dispatch={dispatch}
                      />
                    )),
                  )}
                </Grupo>
              )}
            </div>
          </div>

          <div className="flex shrink-0 flex-col gap-2 border-t border-zinc-300/70 bg-white px-4 py-3">
            {error && (
              <p role="alert" className="text-sm font-medium text-red-700">
                {error}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <form method="dialog">
                <button className={`${BOTON_SECUNDARIO} px-4 py-2`}>{t("alumno.alumnito.cancelar")}</button>
              </form>
              <button
                type="button"
                onClick={() => void onGuardar()}
                disabled={guardando}
                className={`${BOTON_PRIMARIO} px-4 py-2`}
              >
                {guardando ? t("alumno.alumnito.guardando") : hayCambios(estado) ? t("alumno.alumnito.guardar") : t("alumno.alumnito.guardarAsi")}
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
  const t = useT();
  const { apariencia, abrir, boton } = useMiAlumnito();
  return (
    <button
      ref={boton}
      type="button"
      aria-haspopup="dialog"
      aria-label={t("alumno.alumnito.boton", { descripcion: describir(apariencia, t) })}
      title={t("alumno.alumnito.titulo")}
      onClick={(e) => abrir(e.currentTarget)}
      className={`grid size-9 shrink-0 place-items-center rounded-lg hover:bg-zinc-100 ${FOCO}`}
    >
      <Alumnito apariencia={apariencia} size="sm" className="size-8" />
    </button>
  );
}

/** localStorage key: the alumnito's bubble has been seen (closed, or the dressing room opened). */
export const GLOBO_ALUMNITO = "radar.globo.alumnito";

// After the first time, the bubble comes back on about 1 in 10 page loads, as a gentle reminder.
// Decided once per load in the browser (the server never shows it).
let suerte: boolean | undefined;
const leerSuerte = () => (suerte ??= Math.random() < 0.1);
const sinSuscripcion = () => () => {};

/**
 * A bubble under the alumnito of the bar (#290). Always the first time (nothing chosen and never
 * closed); after that, on about 10 % of the page loads. × hides it for this load.
 * The parent puts it next to <BotonAlumnito> in a `relative` box.
 */
export function InvitacionAlumnito() {
  const t = useT();
  const { elegido, saltar } = useMiAlumnito();
  const [visto, marcar] = useUnaVez(GLOBO_ALUMNITO);
  const deNuevo = useSyncExternalStore(sinSuscripcion, leerSuerte, () => false);
  const [cerrado, setCerrado] = useState(false);
  const primeraVez = !elegido && !visto;
  // × is the old «Ara no»: the first time it keeps the alumnito it already has.
  const cerrar = () => {
    setCerrado(true);
    if (primeraVez) {
      marcar();
      void saltar();
    }
  };
  if (cerrado || !(primeraVez || deNuevo)) return null;
  return (
    <Globo data-globo="alumnito" onCerrar={cerrar} etiquetaCerrar={t("alumno.cerrar")} className="absolute top-full left-0 mt-3">
      {t("alumno.globos.alumnito")}
    </Globo>
  );
}

function Grupo({ legend, redondas = false, children }: { legend: ReactNode; redondas?: boolean; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-2 text-base font-bold text-zinc-950">{legend}</legend>
      {/* Every thumbnail the same size, in a grid: easier to compare. */}
      <div className={redondas ? "flex flex-wrap gap-3" : "grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2"}>{children}</div>
    </fieldset>
  );
}

const PULSADA =
  "aria-pressed:border-sky-700 aria-pressed:bg-sky-50 aria-pressed:ring-2 aria-pressed:ring-sky-700";

/** The chosen one shows more than a colour: a tick in the corner. */
function Marca({ pulsada }: { pulsada: boolean }) {
  if (!pulsada) return null;
  return (
    <span aria-hidden className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-sky-700 text-white ring-2 ring-white">
      <IconoCheck className="size-3" />
    </span>
  );
}

/** «Nada»: a circle crossed out. */
function IconoNada({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" className={className}>
      <circle cx="12" cy="12" r="8" />
      <path d="m6.5 17.5 11-11" />
    </svg>
  );
}

/** A colour: a round swatch, with its name for screen readers and aria-pressed. */
function Opcion({ pulsada, nombre, onClick, children }: { pulsada: boolean; nombre: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pulsada}
      aria-label={nombre}
      title={nombre}
      onClick={onClick}
      className={`relative grid size-14 place-items-center rounded-full border border-zinc-300 bg-white hover:bg-zinc-50 ${PULSADA} ${FOCO}`}
    >
      {children}
      <Marca pulsada={pulsada} />
    </button>
  );
}

/** A thumbnail with its name underneath: all the same size, the picture centred. */
function Ficha({ pulsada, etiqueta, nombre, onClick, children }: {
  pulsada: boolean;
  /** For screen readers, when the visible name is not enough («Sombrero: nada»). */
  etiqueta?: string;
  nombre: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pulsada}
      aria-label={etiqueta}
      onClick={onClick}
      className={`relative flex h-28 flex-col items-center justify-center gap-1 rounded-lg border border-zinc-300 bg-white px-1 py-2 hover:bg-zinc-50 ${PULSADA} ${FOCO}`}
    >
      <span className="grid size-14 place-items-center">{children}</span>
      <span className="line-clamp-2 text-center text-xs leading-tight font-medium">{nombre}</span>
      <Marca pulsada={pulsada} />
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
    <Ficha pulsada={pulsada} nombre={nombre} onClick={() => dispatch(accion)}>
      <Alumnito apariencia={apariencia} size="sm" className="size-14" />
    </Ficha>
  );
}
