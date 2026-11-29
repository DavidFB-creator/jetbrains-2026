"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * The title bar and the notices under it (the whiteboard one…), pinned to the top while the page
 * scrolls. Its height goes to `--alto-barra` on the page, so whatever else is sticky (the exercise
 * list, the Tutor) stops just under it instead of hiding behind it.
 */
export function BarraFija({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement;
    const update = () => root.style.setProperty("--alto-barra", `${el.offsetHeight}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--alto-barra");
    };
  }, []);
  return (
    <div ref={ref} className="sticky top-0 z-30">
      {children}
    </div>
  );
}
