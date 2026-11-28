import type { ReactNode } from "react";
import type { RunnerStatus } from "@/lib/pyodide";
import { IconoArchivo } from "@/components/ui/iconos";
import { RadarTutor } from "@/components/ui/radar";

/**
 * The tab on top of the code, like an editor tab in an IDE: the program is a
 * file and the student is working on it. Decorative (the code area has its own
 * label, and «Comprobar» says when Python is loading), so on phones it gives
 * its space to the exercise.
 */
export function PestanaArchivo({ nombre = "programa.py", detalle }: { nombre?: string; detalle?: ReactNode }) {
  return (
    <div
      aria-hidden
      className="hidden items-end gap-2 border-b border-zinc-200 bg-zinc-100 px-2 pt-1.5 text-xs sm:flex dark:border-white/[0.07] dark:bg-[#18191c]"
    >
      <span className="-mb-px flex items-center gap-1.5 rounded-t-md border border-b-0 border-zinc-200 bg-zinc-50 px-3 py-1.5 font-semibold text-zinc-800 dark:border-white/[0.07] dark:bg-[#131417] dark:text-zinc-200">
        <IconoArchivo className="size-3.5 text-sky-700 dark:text-sky-400" />
        {nombre}
      </span>
      {detalle && <span className="ml-auto pr-1 pb-1.5 text-zinc-600 dark:text-zinc-400">{detalle}</span>}
    </div>
  );
}

/** Python's state in the editor tab, like the interpreter in an IDE's status bar. */
export function EstadoPython({ estado }: { estado: RunnerStatus }) {
  if (estado === "loading") {
    return (
      <span className="flex items-center gap-1.5">
        <RadarTutor pensando className="size-3.5" />
        Preparando Python…
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1.5">
      <span className={`size-2 rounded-full ${estado === "failed" ? "bg-red-500" : "bg-emerald-500"}`} />
      {estado === "failed" ? "Python no disponible" : "Python"}
    </span>
  );
}
