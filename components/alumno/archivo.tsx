import type { ReactNode } from "react";
import type { RunnerStatus } from "@/lib/pyodide";
import { IconoPython } from "@/components/ui/iconos";
import { useT } from "@/lib/i18n/cliente";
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
      className="hidden items-end gap-2 border-b border-zinc-200 bg-zinc-100 px-2 pt-1.5 text-xs sm:flex"
    >
      <span className="-mb-px flex items-center gap-1.5 rounded-t-md border border-b-0 border-zinc-200 bg-zinc-50 px-3 py-1.5 font-semibold text-zinc-800">
        <IconoPython className="size-3.5" />
        {nombre}
      </span>
      {detalle && <span className="ml-auto pr-1 pb-1.5 text-zinc-600">{detalle}</span>}
    </div>
  );
}

/** Python's state in the editor tab, like the interpreter in an IDE's status bar. */
export function EstadoPython({ estado }: { estado: RunnerStatus }) {
  const t = useT();
  if (estado === "loading") {
    return (
      <span className="flex items-center gap-1.5">
        <RadarTutor pensando className="size-3.5" />
        {t("alumno.python.preparando")}
      </span>
    );
  }
  // Ready says nothing: the file already ends in .py. Only a failure is worth a word.
  if (estado !== "failed") return null;
  return (
    <span className="flex items-center gap-1.5">
      <span className="size-2 rounded-full bg-red-500" />
      {t("alumno.python.noDisponible")}
    </span>
  );
}
