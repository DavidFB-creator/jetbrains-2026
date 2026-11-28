"use client";

import { useRef, useState } from "react";
import { Kodee } from "@/components/ui/kodee";
import type { TeachingStatus } from "@/lib/clase/explicado-servidor";
import type { ExplanationStyle, MisconceptionId } from "@/lib/types";
import { Boton } from "./Boton";
import { noteSession } from "./sesion";

/** The «Errores repetidos» heading: where the focus goes when a card disappears. */
export const GROUPS_HEADING_ID = "grupos-titulo";

const STYLE_LABEL: Record<ExplanationStyle, string> = {
  analogia: "la analogía",
  dibujo: "el dibujo",
  ejemplo: "el ejemplo",
};

export function formatClock(iso: string): string {
  return new Date(iso).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
}

/** «Explicado a las 10:42 · desde entonces, 3 de 6 lo han resuelto». Never names anyone. */
export function ResumenExplicado({ mark }: { mark: TeachingStatus }) {
  const all = mark.total > 0 && mark.solved === mark.total;
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
    <span
      className={`mt-2 inline-flex flex-wrap items-center gap-x-2 rounded-md px-2.5 py-1 text-base font-semibold ${
        all ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-400/15 dark:text-emerald-200" : "bg-sky-100 text-sky-950 dark:bg-sky-400/15 dark:text-sky-100"
      }`}
    >
      <span>
        Explicado a las {formatClock(mark.explainedAt)}
        {mark.explanation && <span className="font-normal"> con {STYLE_LABEL[mark.explanation.style]}</span>}
      </span>
      <span aria-hidden>·</span>
      <span className="tabular-nums">
        desde entonces, {mark.solved} de {mark.total} lo {mark.solved === 1 ? "ha" : "han"} resuelto
      </span>
    </span>
    {/* The explanation worked (#197). */}
    {mark.solved > 0 && <Kodee pose="enamorado-1" size="sm" />}
    </span>
  );
}

/** «Lo he explicado» / «Deshacer», inside a group card. */
export function BotonesExplicado({
  category,
  mark,
  onChange,
  canMarkAgain = true,
}: {
  category: MisconceptionId;
  mark: TeachingStatus | undefined;
  onChange: () => void;
  /** False when the group is empty now: there is nobody to explain it to again. */
  canMarkAgain?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const markRef = useRef<HTMLButtonElement>(null);
  // Read out by screen readers after a click: the button label alone may change silently.
  const [done, setDone] = useState("");

  async function send(method: "POST" | "DELETE") {
    setBusy(true);
    setError(null);
    setDone("");
    try {
      const res = await fetch("/api/clase/explicado", {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ category }),
      });
      noteSession(res);
      if (!res.ok) {
        const data: unknown = await res.json().catch(() => null);
        const message = (data as { error?: unknown } | null)?.error;
        throw new Error(typeof message === "string" ? message : "No se ha podido conectar con el servidor.");
      }
      onChange();
      setDone(method === "POST" ? "Marcado como explicado ahora." : "Marca quitada.");
      // «Deshacer» disappears with the mark: leave the focus on the button that stays,
      // or on the section title when the whole card goes away (an emptied group).
      if (method === "DELETE") (markRef.current ?? document.getElementById(GROUPS_HEADING_ID))?.focus();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2 border-t border-zinc-200 pt-4 dark:border-white/[0.07]">
      <h3 className="text-lg font-semibold text-zinc-950 dark:text-zinc-50">¿Ha funcionado la explicación?</h3>
      <p className="text-base text-zinc-700 dark:text-zinc-300">
        {mark
          ? "Cuenta, de los alumnos que estaban en el grupo cuando lo explicaste, cuántos lo han resuelto después."
          : "Si lo explicas a la clase, márcalo: desde ese momento verás cuántos de este grupo lo resuelven."}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        {canMarkAgain && (
          <Boton
            ref={markRef}
            type="button"
            inactive={busy}
            onClick={() => send("POST")}
            className={
              mark
                ? "rounded-md bg-white px-3 py-1.5 text-base font-semibold text-sky-900 ring-1 ring-sky-700 hover:bg-sky-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 dark:bg-[#1b1c20] dark:text-sky-200 dark:ring-sky-400 dark:hover:bg-sky-400/10"
                : "rounded-md bg-sky-700 px-4 py-2 text-lg font-semibold text-white hover:bg-sky-800 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
            }
          >
            {mark ? "Lo he vuelto a explicar" : "Lo he explicado"}
          </Boton>
        )}
        {mark && (
          <Boton
            type="button"
            inactive={busy}
            onClick={() => send("DELETE")}
            className="text-base font-medium text-zinc-800 underline aria-disabled:cursor-not-allowed aria-disabled:opacity-50 dark:text-zinc-200"
          >
            Deshacer
          </Boton>
        )}
      </div>
      <p role="status" className="sr-only">
        {done}
      </p>
      {error && (
        <p className="rounded-md bg-red-50 p-3 text-base text-red-800 ring-1 ring-red-200 dark:bg-red-400/10 dark:text-red-300 dark:ring-red-400/30" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
