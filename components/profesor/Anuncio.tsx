"use client";

import { useState } from "react";

/**
 * Remembers the last value and, when a new one arrives, describes what changed.
 * Returns the sentence to announce, which stays until something else changes.
 * The first value (on load) is never announced. Uses React's pattern of state
 * derived from the previous render, so nothing runs in an effect.
 */
export function useAnuncio<T>(value: T | null, describe: (prev: T, next: T) => string[]): string {
  const [prev, setPrev] = useState<T | null>(value);
  const [text, setText] = useState("");
  if (value !== null && value !== prev) {
    setPrev(value);
    if (prev !== null) {
      const changes = describe(prev, value);
      if (changes.length > 0) setText(`${changes.join(". ")}.`);
    }
  }
  return text;
}

/**
 * A polite live region, invisible on screen. It is always in the page (empty at
 * first), so screen readers pick up its changes; it holds one short sentence.
 */
export function Anuncio({ text }: { text: string }) {
  return (
    <p role="status" aria-live="polite" aria-atomic="true" className="sr-only">
      {text}
    </p>
  );
}
