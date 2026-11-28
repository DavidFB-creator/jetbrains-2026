"use client";

import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  type ComponentProps,
  type ReactNode,
  type Ref,
  type RefObject,
} from "react";
import { dibujarPizarra, PALETAS, temaDe } from "./dibujar";
import type { Stroke } from "./trazos";

export type LienzoHandle = { redibujar: () => void };

type Props = {
  strokes: readonly Stroke[];
  /** The stroke being drawn right now: drawn on top of the rest, without a React render per point. */
  live?: RefObject<Stroke | null>;
  handle?: Ref<LienzoHandle>;
  /** Accessible name of the drawing (role="img"). */
  label: string;
  /** Size of the box (it keeps 16:9). */
  className?: string;
  /** Shown on top of the drawing, for example when it is empty. */
  children?: ReactNode;
} & Pick<ComponentProps<"canvas">, "onPointerDown" | "onPointerMove" | "onPointerUp" | "onPointerCancel">;

/**
 * The whiteboard (#201): a 16:9 canvas that draws the strokes at its size and in the theme
 * of the page, sharp on any screen (devicePixelRatio). It redraws at most once per frame,
 * when the strokes, its size or the theme change.
 */
export function Lienzo({ strokes, live, handle, label, className = "", children, ...pointer }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokesRef = useRef(strokes);
  const liveRef = useRef(live);
  const frame = useRef(0);

  useEffect(() => {
    liveRef.current = live;
  }, [live]);

  const paint = useCallback(() => {
    frame.current = 0;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const box = canvas.getBoundingClientRect();
    if (box.width === 0) return; // hidden (a closed dialog): drawn when it shows
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(box.width * ratio);
    const height = Math.round(box.height * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const current = liveRef.current?.current;
    dibujarPizarra(canvas, current ? [...strokesRef.current, current] : strokesRef.current, PALETAS[temaDe(canvas)]);
  }, []);

  const redraw = useCallback(() => {
    if (!frame.current) frame.current = requestAnimationFrame(paint);
  }, [paint]);

  useImperativeHandle(handle, () => ({ redibujar: redraw }), [redraw]);

  useEffect(() => {
    strokesRef.current = strokes;
    redraw();
  }, [strokes, redraw]);

  // Its size, the theme switch of the page and the system theme.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = new ResizeObserver(redraw);
    resize.observe(canvas);
    const theme = new MutationObserver(redraw);
    const root = canvas.closest("[data-tema-raiz]");
    if (root) theme.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    const system = window.matchMedia("(prefers-color-scheme: dark)");
    system.addEventListener("change", redraw);
    return () => {
      resize.disconnect();
      theme.disconnect();
      system.removeEventListener("change", redraw);
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    };
  }, [redraw]);

  return (
    <div
      className={`relative aspect-video overflow-hidden rounded-xl bg-white ring-1 ring-zinc-300 dark:bg-[#1b1c20] dark:ring-white/15 ${className}`}
    >
      <canvas ref={canvasRef} role="img" aria-label={label} className="block size-full touch-none" {...pointer} />
      {children}
    </div>
  );
}
