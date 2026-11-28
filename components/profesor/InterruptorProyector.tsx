"use client";

import { useEffect } from "react";
import { setProjectorMode, useProjectorMode } from "./modo-proyector";

/** «Modo proyector»: hides the students' names behind stable aliases. */
export function InterruptorProyector() {
  const on = useProjectorMode();

  // Opening /profesor?proyector=1 turns the mode on and remembers it, like the switch.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("proyector") === "1") setProjectorMode(true);
  }, []);

  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => setProjectorMode(!on)}
      className={`flex items-center gap-3 rounded-full px-4 py-2 text-lg font-semibold ring-2 focus-visible:outline-none focus-visible:ring-4 ${
        on ? "bg-violet-700 text-white ring-violet-700 dark:ring-violet-400" : "bg-white text-zinc-900 ring-zinc-400 hover:bg-zinc-100 dark:bg-[#1b1c20] dark:text-zinc-100 dark:ring-white/20 dark:hover:bg-white/[0.06]"
      }`}
    >
      <span
        aria-hidden
        className={`relative inline-block h-6 w-11 rounded-full motion-safe:transition-colors ${on ? "bg-white/40" : "bg-zinc-300 dark:bg-white/20"}`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow motion-safe:transition-all dark:bg-[#1b1c20] ${on ? "left-[1.375rem]" : "left-0.5"}`}
        />
      </span>
      {on ? "Modo proyector: nombres ocultos" : "Modo proyector: desactivado"}
    </button>
  );
}
