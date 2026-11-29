"use client";

import { useEffect, useRef, useState } from "react";
import { Kodee } from "@/components/ui/kodee";

/** After this long without a key, Kodee stops «writing». */
export const PAUSA_ESCRITURA_MS = 1000;

/**
 * Whether the student is typing: true on every change, false after PAUSA_ESCRITURA_MS without
 * one. `marcar` goes in the box's onChange.
 */
export function useEscribiendo(pausaMs = PAUSA_ESCRITURA_MS) {
  const [escribiendo, setEscribiendo] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const marcar = () => {
    setEscribiendo(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setEscribiendo(false), pausaMs);
  };
  return { escribiendo, marcar };
}

/**
 * Kodee in the Tutor's header (#323), like Claude Code's: while the student types, it «writes»
 * too (the official «Drawing» pose, with a pencil, and three dots that bounce); when they stop, it
 * goes back to its still pose. Decorative: nothing is announced. With «reduce motion», only the
 * pose changes and the dots stay still. Small (32 px), in the header: it never covers the box.
 */
export function KodeeEscribe({ escribiendo }: { escribiendo: boolean }) {
  return (
    <span aria-hidden="true" data-escribiendo={escribiendo} className="flex items-center gap-1">
      {escribiendo && (
        <span className="flex items-end gap-0.5 pb-1">
          {[0, 150, 300].map((delay) => (
            <span
              key={delay}
              className="size-1.5 rounded-full bg-zinc-500 motion-safe:animate-bounce"
              style={{ animationDelay: `${delay}ms` }}
            />
          ))}
        </span>
      )}
      <Kodee pose={escribiendo ? "dibujando" : "sosteniendo"} size="sm" className="[&_img]:size-8" />
    </span>
  );
}
