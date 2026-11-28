"use client";

import { useEffect, useReducer, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { loginUrl } from "@/components/profesor/sesion";
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, FOCO, ISLA } from "@/components/ui/estilos";
import { IconoArreglar, IconoDescargar } from "@/components/ui/iconos";
import { Kodee } from "@/components/ui/kodee";
import { EnviarAlDiario } from "./diario";
import { NOMBRE_COLOR, pizarraPng } from "./dibujar";
import { crearGuardador, type Guardado } from "./guardar";
import { historia, historiaInicial } from "./historia";
import { IconoDeshacer, IconoGoma, IconoPapelera, IconoRehacer } from "./iconos";
import { Lienzo, type LienzoHandle } from "./lienzo";
import { addPoint, COLORES, toBoard, type ColorId, type Stroke } from "./trazos";

type Size = Stroke["size"];

/** The swatch of each ink, in the theme of the page (the same colours as dibujar.ts). */
const MUESTRA: Record<ColorId, string> = {
  tinta: "bg-zinc-900 dark:bg-zinc-100",
  azul: "bg-sky-700 dark:bg-sky-400",
  rojo: "bg-red-600 dark:bg-red-400",
  verde: "bg-green-700 dark:bg-green-400",
  naranja: "bg-orange-700 dark:bg-orange-400",
};
const GROSOR: { size: Size; nombre: string; punto: string }[] = [
  { size: 0, nombre: "Fino", punto: "size-1.5" },
  { size: 1, nombre: "Medio", punto: "size-2.5" },
  { size: 2, nombre: "Grueso", punto: "size-4" },
];

// A tool button: pressed in blue, like the main action.
const HERRAMIENTA = `${BOTON_SECUNDARIO} h-10 min-w-10 px-2.5 text-sm aria-pressed:border-sky-700 aria-pressed:bg-sky-700 aria-pressed:text-white aria-pressed:hover:bg-sky-800 dark:aria-pressed:border-sky-400 dark:aria-pressed:bg-sky-400 dark:aria-pressed:text-zinc-950 dark:aria-pressed:hover:bg-sky-300`;
const ACCION = `${BOTON_SECUNDARIO} size-10`;

const MENSAJE: Record<Exclude<Guardado, "sesion">, string> = {
  guardado: "Guardada",
  guardando: "Guardando…",
  error: "No se ha podido guardar. Lo vuelvo a intentar…",
  llena: "Está demasiado llena para guardarla: borra algo.",
};

/**
 * The teacher's whiteboard (#201): pen, eraser, widths, colours, undo and redo, clear and PNG.
 * It saves the strokes about 500 ms after each change, and «Compartir con la clase» lets the
 * students see it (read only) from /alumno.
 */
export function PizarraProfesor({ initial }: { initial: { strokes: Stroke[]; shared: boolean } }) {
  const [tool, setTool] = useState<Stroke["tool"]>("pen");
  const [color, setColor] = useState<ColorId>("tinta");
  const [size, setSize] = useState<Size>(1);
  const [{ strokes, undo, redo }, dispatch] = useReducer(historia, initial.strokes, historiaInicial);
  const [shared, setShared] = useState(initial.shared);
  const [drawing, setDrawing] = useState(false);
  const [estado, setEstado] = useState<Guardado>("guardado");
  const [guardador] = useState(() => crearGuardador(setEstado));

  const live = useRef<Stroke | null>(null);
  const pointerId = useRef<number | null>(null);
  const lienzo = useRef<LienzoHandle>(null);
  const confirmar = useRef<HTMLDialogElement>(null);

  // Save each change: sharing on or off right away, strokes after a short pause.
  const last = useRef({ strokes, shared });
  useEffect(() => {
    const before = last.current;
    if (before.strokes === strokes && before.shared === shared) return;
    last.current = { strokes, shared };
    guardador.cambiar({ strokes, shared }, before.shared !== shared);
  }, [strokes, shared, guardador]);

  // Leaving the page (or the app): what is left goes now.
  useEffect(() => {
    const flush = () => guardador.vaciar();
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [guardador]);

  // Ctrl+Z, Ctrl+Y and Ctrl+Shift+Z (⌘ on a Mac).
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === "z" && !e.shiftKey) dispatch({ type: "deshacer" });
      else if (key === "y" || (key === "z" && e.shiftKey)) dispatch({ type: "rehacer" });
      else return;
      e.preventDefault();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function start(e: PointerEvent<HTMLCanvasElement>) {
    // One stroke at a time: a second finger (or the palm) does not draw.
    if (pointerId.current !== null || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerId.current = e.pointerId;
    const points: number[] = [];
    addPoint(points, ...toBoard(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect()));
    live.current = { tool, color, size, points };
    setDrawing(true);
    lienzo.current?.redibujar();
  }

  function move(e: PointerEvent<HTMLCanvasElement>) {
    if (e.pointerId !== pointerId.current || !live.current) return;
    const box = e.currentTarget.getBoundingClientRect();
    // Every position since the last event, not only the last one: smooth lines with a pen.
    const coalesced = e.nativeEvent.getCoalescedEvents?.();
    for (const event of coalesced?.length ? coalesced : [e.nativeEvent]) {
      addPoint(live.current.points, ...toBoard(event.clientX, event.clientY, box));
    }
    lienzo.current?.redibujar();
  }

  function end(e: PointerEvent<HTMLCanvasElement>) {
    if (e.pointerId !== pointerId.current) return;
    pointerId.current = null;
    const stroke = live.current;
    live.current = null;
    setDrawing(false);
    if (stroke) dispatch({ type: "trazo", stroke });
  }

  async function download() {
    const blob = await pizarraPng(strokes);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `pizarra-${marcaDeTiempo(new Date())}.png`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 px-4 py-3 sm:px-6">
      <div className={`${ISLA} flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2`}>
        <Grupo label="Herramienta">
          <button type="button" aria-pressed={tool === "pen"} onClick={() => setTool("pen")} className={HERRAMIENTA}>
            <IconoArreglar className="size-4" />
            Lápiz
          </button>
          <button type="button" aria-pressed={tool === "eraser"} onClick={() => setTool("eraser")} className={HERRAMIENTA}>
            <IconoGoma className="size-4" />
            Goma
          </button>
        </Grupo>
        <Grupo label="Grosor">
          {GROSOR.map((g) => (
            <button
              key={g.size}
              type="button"
              aria-pressed={size === g.size}
              aria-label={`Grosor ${g.nombre.toLowerCase()}`}
              title={g.nombre}
              onClick={() => setSize(g.size)}
              className={HERRAMIENTA}
            >
              <span aria-hidden className={`${g.punto} rounded-full bg-current`} />
            </button>
          ))}
        </Grupo>
        <Grupo label="Color">
          {COLORES.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={color === c}
              aria-label={NOMBRE_COLOR[c]}
              title={NOMBRE_COLOR[c]}
              onClick={() => {
                setColor(c);
                setTool("pen"); // picking a colour means drawing with it
              }}
              className={`grid size-9 place-items-center rounded-lg ring-zinc-900 aria-pressed:ring-2 dark:ring-zinc-100 ${FOCO}`}
            >
              <span aria-hidden className={`size-6 rounded-full ring-1 ring-black/10 dark:ring-white/20 ${MUESTRA[c]}`} />
            </button>
          ))}
        </Grupo>
        <Grupo label="Deshacer y rehacer">
          <button
            type="button"
            disabled={undo.length === 0}
            onClick={() => dispatch({ type: "deshacer" })}
            aria-label="Deshacer"
            aria-keyshortcuts="Control+Z"
            title="Deshacer (Ctrl+Z)"
            className={ACCION}
          >
            <IconoDeshacer className="size-4" />
          </button>
          <button
            type="button"
            disabled={redo.length === 0}
            onClick={() => dispatch({ type: "rehacer" })}
            aria-label="Rehacer"
            aria-keyshortcuts="Control+Y Control+Shift+Z"
            title="Rehacer (Ctrl+Y)"
            className={ACCION}
          >
            <IconoRehacer className="size-4" />
          </button>
        </Grupo>
        <Grupo label="Pizarra">
          <button
            type="button"
            disabled={strokes.length === 0}
            onClick={() => confirmar.current?.showModal()}
            aria-label="Borrar todo"
            title="Borrar todo"
            className={ACCION}
          >
            <IconoPapelera className="size-4" />
          </button>
          <button
            type="button"
            disabled={strokes.length === 0}
            onClick={() => void download()}
            aria-label="Descargar PNG"
            title="Descargar PNG"
            className={ACCION}
          >
            <IconoDescargar className="size-4" />
          </button>
        </Grupo>
        {/* Today's whiteboard to every family, with one sentence (#216). */}
        <EnviarAlDiario strokes={strokes} />
        <button
          type="button"
          role="switch"
          aria-checked={shared}
          onClick={() => setShared((s) => !s)}
          className={`ml-auto inline-flex h-10 items-center gap-2 rounded-lg px-1 text-sm font-semibold ${FOCO}`}
        >
          <span
            aria-hidden
            className={`relative h-6 w-10 rounded-full transition-colors duration-150 motion-reduce:transition-none ${shared ? "bg-emerald-600 dark:bg-emerald-500" : "bg-zinc-300 dark:bg-white/20"}`}
          >
            <span
              className={`absolute top-1 left-1 size-4 rounded-full bg-white shadow-sm transition-transform duration-150 motion-reduce:transition-none ${shared ? "translate-x-4" : ""}`}
            />
          </span>
          Compartir con la clase
        </button>
      </div>

      {/* The board as big as it fits, always 16:9 (the students see the same shape). */}
      <div className="grid min-h-0 flex-1 place-items-center [container-type:size]">
        <Lienzo
          strokes={strokes}
          live={live}
          handle={lienzo}
          label="Pizarra del profesor"
          className={`w-[min(100cqw,calc(100cqh*16/9))] ${tool === "eraser" ? "cursor-cell" : "cursor-crosshair"}`}
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
        >
          {strokes.length === 0 && !drawing && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3">
              {/* Kodee drawing, while the board is empty (#212). */}
              <Kodee pose="dibujando" size="md" />
              <p className="text-center text-2xl font-semibold text-zinc-500 dark:text-zinc-400">Empieza a dibujar</p>
            </div>
          )}
        </Lienzo>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 text-sm text-zinc-600 dark:text-zinc-400">
        <p className="max-sm:hidden">
          Atajos: <Tecla>Ctrl+Z</Tecla> deshacer · <Tecla>Ctrl+Y</Tecla> rehacer
        </p>
        <p className={shared ? "font-semibold text-emerald-800 dark:text-emerald-300" : ""}>
          {shared ? "La clase la está viendo" : "Solo la ves tú"}
        </p>
        <p role="status" className={estado === "error" || estado === "llena" || estado === "sesion" ? "font-semibold text-red-700 dark:text-red-400" : ""}>
          {estado === "sesion" ? (
            <>
              La sesión de profesor ha caducado y no se guarda.{" "}
              <a href={loginUrl()} className={`rounded underline underline-offset-2 ${FOCO}`}>
                Vuelve a entrar
              </a>
            </>
          ) : (
            MENSAJE[estado]
          )}
        </p>
      </div>

      <dialog
        ref={confirmar}
        aria-labelledby="borrar-titulo"
        className={`${ISLA} m-auto w-[min(26rem,calc(100vw-2rem))] p-5 text-zinc-900 backdrop:bg-zinc-950/50 dark:text-zinc-100`}
      >
        <h2 id="borrar-titulo" className="text-lg font-bold">
          ¿Borrar toda la pizarra?
        </h2>
        <p className="mt-2 text-zinc-700 dark:text-zinc-300">Si te arrepientes, la recuperas con Deshacer.</p>
        {/* showModal() puts the focus on the first button: Cancelar, the safe one. */}
        <form method="dialog" className="mt-5 flex justify-end gap-2">
          <button className={`${BOTON_SECUNDARIO} px-4 py-2`}>
            Cancelar
          </button>
          <button onClick={() => dispatch({ type: "borrar" })} className={`${BOTON_PRIMARIO} px-4 py-2`}>
            Borrar todo
          </button>
        </form>
      </dialog>
    </div>
  );
}

function Grupo({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-1">
      {children}
    </div>
  );
}

function Tecla({ children }: { children: ReactNode }) {
  return (
    <kbd className="rounded border border-zinc-300 bg-white px-1.5 py-0.5 font-(family-name:--font-codigo) text-xs text-zinc-800 dark:border-white/15 dark:bg-white/[0.06] dark:text-zinc-200">
      {children}
    </kbd>
  );
}

/** 2026-11-28-1405, for the PNG's name. */
function marcaDeTiempo(date: Date): string {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}-${two(date.getHours())}${two(date.getMinutes())}`;
}
