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
import { dibujarPizarra, PALETA } from "./dibujar";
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
 * The whiteboard (#201): a 16:9 canvas that draws the strokes at its size, sharp on any screen
 * (devicePixelRatio). It redraws at most once per frame, when the strokes or its size change.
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
    dibujarPizarra(canvas, current ? [...strokesRef.current, current] : strokesRef.current, PALETA);
  }, []);

  const redraw = useCallback(() => {
    if (!frame.current) frame.current = requestAnimationFrame(paint);
  }, [paint]);

  useImperativeHandle(handle, () => ({ redibujar: redraw }), [redraw]);

  useEffect(() => {
    strokesRef.current = strokes;
    redraw();
  }, [strokes, redraw]);

  // Its size.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = new ResizeObserver(redraw);
    resize.observe(canvas);
    return () => {
      resize.disconnect();
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    };
  }, [redraw]);

  return (
    <div
      className={`relative aspect-video overflow-hidden rounded-xl bg-white ring-1 ring-zinc-300 ${className}`}
    >
      <canvas ref={canvasRef} role="img" aria-label={label} className="block size-full touch-none" {...pointer} />
      {children}
    </div>
  );
}
