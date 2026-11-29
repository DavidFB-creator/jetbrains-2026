"use client";

import { useRef, useState } from "react";
import { Kodee } from "@/components/ui/kodee";
import type { TeachingStatus } from "@/lib/clase/explicado-servidor";
import type { MisconceptionId } from "@/lib/types";
import { Boton } from "./Boton";
import { noteSession } from "./sesion";
import { LOCALE, type Idioma } from "@/lib/i18n/idiomas";
import { useIdioma, useT } from "@/lib/i18n/cliente";

/** The «Errores repetidos» heading: where the focus goes when a card disappears. */
export const GROUPS_HEADING_ID = "grupos-titulo";

export function formatClock(iso: string, idioma: Idioma = "es"): string {
  return new Date(iso).toLocaleTimeString(LOCALE[idioma], { hour: "2-digit", minute: "2-digit" });
}

/** «Explicado a las 10:42 · desde entonces, 3 de 6 lo han resuelto». Never names anyone. */
export function ResumenExplicado({ mark }: { mark: TeachingStatus }) {
  const { idioma, t } = useIdioma();
  const all = mark.total > 0 && mark.solved === mark.total;
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
    <span
      className={`mt-2 inline-flex flex-wrap items-center gap-x-2 rounded-md px-2.5 py-1 text-base font-semibold ${
        all ? "bg-emerald-100 text-emerald-900" : "bg-sky-100 text-sky-950"
      }`}
    >
      <span>
        {t("profesor.explicado.explicadoA", { hora: formatClock(mark.explainedAt, idioma) })}
        {mark.explanation && (
          <span className="font-normal">{t("profesor.explicado.con", { estilo: t(`profesor.explicado.estilo.${mark.explanation.style}`) })}</span>
        )}
        {/* #307: two sentences, not data joined with «·». */}.
      </span>
      <span className="tabular-nums">
        {t(mark.solved === 1 ? "profesor.explicado.desdeUno" : "profesor.explicado.desde", { resueltos: mark.solved, total: mark.total })}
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
  const t = useT();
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
        throw new Error(typeof message === "string" ? message : t("profesor.comun.sinConexionServidor"));
      }
      onChange();
      setDone(method === "POST" ? t("profesor.explicado.marcado") : t("profesor.explicado.quitada"));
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
    <div className="flex flex-col gap-2 border-t border-zinc-200 pt-4">
      <h3 className="text-lg font-semibold text-zinc-950">{t("profesor.explicado.haFuncionado")}</h3>
      <p className="text-base text-zinc-700">
        {mark
          ? t("profesor.explicado.cuentaMarcado")
          : t("profesor.explicado.siLoExplicas")}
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
                ? "rounded-md bg-white px-3 py-1.5 text-base font-semibold text-sky-900 ring-1 ring-sky-700 hover:bg-sky-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
                : "rounded-md bg-sky-700 px-4 py-2 text-lg font-semibold text-white hover:bg-sky-800 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
            }
          >
            {mark ? t("profesor.explicado.vuelto") : t("profesor.explicado.explicado")}
          </Boton>
        )}
        {mark && (
          <Boton
            type="button"
            inactive={busy}
            onClick={() => send("DELETE")}
            className="text-base font-medium text-zinc-800 underline aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
          >
            {t("profesor.explicado.deshacer")}
          </Boton>
        )}
      </div>
      <p role="status" className="sr-only">
        {done}
      </p>
      {error && (
        <p className="rounded-md bg-red-50 p-3 text-base text-red-800 ring-1 ring-red-200" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
