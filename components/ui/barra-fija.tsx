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
    const update = () => root.style.setProperty("--alto-barra", `${Math.ceil(el.getBoundingClientRect().height)}px`);
    update();
    // Belt and braces: in Firefox a notice that appears after loading (the whiteboard one) did not
    // always reach the ResizeObserver, and the exercise list stuck behind it. Any change inside the
    // bar, the fonts loading or the window resizing measures it again.
    const sizes = new ResizeObserver(update);
    sizes.observe(el);
    const changes = new MutationObserver(() => requestAnimationFrame(update));
    changes.observe(el, { childList: true, subtree: true, attributes: true, characterData: true });
    window.addEventListener("resize", update);
    void document.fonts?.ready.then(update);
    return () => {
      sizes.disconnect();
      changes.disconnect();
      window.removeEventListener("resize", update);
      // The value stays: when moving to another exercise the new bar measures itself at once, and
      // removing it here could race with that and leave the list behind the bar.
    };
  }, []);
  return (
    <div ref={ref} className="sticky top-0 z-30">
      {children}
    </div>
  );
}
