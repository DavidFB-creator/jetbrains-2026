"use client";

import { useEffect, useRef } from "react";

/**
 * Brings an element into view when `shown` changes to something: the verdict
 * of «Comprobar» can appear below the fold, and the student should not have to
 * look for it. Scrolls only as much as needed; without animation if the student
 * prefers reduced motion. The focus does not move.
 */
export function useVerAlAparecer<T extends HTMLElement>(shown: unknown) {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (!shown || !ref.current) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    ref.current.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }, [shown]);
  return ref;
}
