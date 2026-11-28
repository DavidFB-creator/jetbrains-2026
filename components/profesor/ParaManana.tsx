"use client";

import { useState } from "react";
import { Kodee } from "@/components/ui/kodee";
import { TESELA_SECCION } from "@/components/ui/estilos";
import { IconoCalendario } from "@/components/ui/iconos";
import type { PlanStatus, SavedPlan } from "@/lib/clase/para-manana";
import type { ExerciseType } from "@/lib/types";
import { Boton } from "./Boton";
import { noteSession } from "./sesion";

const TYPE_LABEL: Record<ExerciseType, string> = {
  fix: "Arreglar el bug",
  predict: "Predecir la salida",
  parsons: "Ordenar líneas",
};

const STATUS_STYLE: Record<PlanStatus, { label: string; className: string }> = {
  draft: { label: "Borrador", className: "bg-amber-200 text-amber-950" },
  approved: { label: "Aprobado", className: "bg-emerald-700 text-white" },
  discarded: { label: "Descartado", className: "bg-zinc-300 text-zinc-900 dark:bg-white/20 dark:text-zinc-100" },
};

type Feedback =
  | { kind: "idle" }
  | { kind: "busy"; what: "propose" | PlanStatus }
  | { kind: "notice"; message: string } // not enough data: not an error
  | { kind: "error"; message: string }
  | { kind: "saved"; status: PlanStatus };

class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function send(method: "POST" | "PATCH", body?: unknown): Promise<unknown> {
  const res = await fetch("/api/clase/para-manana", {
    method,
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  noteSession(res);
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const message = (data as { error?: unknown } | null)?.error;
    throw new ApiError(typeof message === "string" ? message : "No se ha podido conectar con el servidor.", res.status);
  }
  return data;
}

/** «Para mañana»: the Analista drafts a warm-up; the teacher edits it and approves or discards it. */
export function ParaManana({ initial }: { initial: SavedPlan | null }) {
  const [plan, setPlan] = useState<SavedPlan | null>(initial);
  const [notes, setNotes] = useState(initial?.teacherNotes ?? "");
  const [feedback, setFeedback] = useState<Feedback>({ kind: "idle" });
  const busy = feedback.kind === "busy";

  async function propose() {
    setFeedback({ kind: "busy", what: "propose" });
    try {
      const data = (await send("POST")) as Pick<SavedPlan, "id" | "proposal">;
      setPlan({ ...data, status: "draft", teacherNotes: null });
      setNotes("");
      setFeedback({ kind: "idle" });
    } catch (e) {
      const err = e as ApiError;
      setFeedback(err.status === 422 ? { kind: "notice", message: err.message } : { kind: "error", message: err.message });
    }
  }

  async function decide(status: PlanStatus) {
    if (!plan) return;
    setFeedback({ kind: "busy", what: status });
    try {
      await send("PATCH", { id: plan.id, status, teacherNotes: notes });
      setPlan({ ...plan, status, teacherNotes: notes.trim() || null });
      setNotes(notes.trim());
      setFeedback({ kind: "saved", status });
    } catch (e) {
      setFeedback({ kind: "error", message: (e as Error).message });
    }
  }

  const dirty = plan !== null && notes.trim() !== (plan.teacherNotes ?? "");

  return (
    <section aria-labelledby="manana-titulo" className="flex flex-col gap-4">
      <header className="flex items-start gap-4">
        <span aria-hidden className={TESELA_SECCION}>
          <IconoCalendario className="size-6" />
        </span>
        <div>
          <h2 id="manana-titulo" tabIndex={-1} className="text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
            Para mañana
          </h2>
          <p className="mt-1 text-lg text-zinc-700 dark:text-zinc-300">
            Un ejercicio de calentamiento para empezar la próxima clase, a partir del error más repetido hoy. Es un
            borrador: no llega a nadie hasta que lo apruebes.
          </p>
        </div>
      </header>

      {plan && (
        <article className="flex flex-col gap-4 rounded-xl bg-white p-6 ring-1 ring-zinc-300 dark:bg-[#1b1c20] dark:ring-white/10">
          <div className="flex flex-wrap items-center gap-3">
            <span className={`rounded-full px-3 py-1 text-base font-semibold ${STATUS_STYLE[plan.status].className}`}>
              {STATUS_STYLE[plan.status].label}
            </span>
            <span className="text-base font-medium text-zinc-700 dark:text-zinc-300">{TYPE_LABEL[plan.proposal.type]}</span>
          </div>
          <h3 className="text-2xl font-bold text-zinc-950 dark:text-zinc-50">{plan.proposal.title}</h3>
          <p className="text-lg text-zinc-900 dark:text-zinc-100">{plan.proposal.statement}</p>
          <pre className="overflow-x-auto rounded-md bg-zinc-900 p-4 font-(family-name:--font-codigo) [font-variant-ligatures:none] text-lg text-zinc-50 dark:bg-[#131417] dark:ring-1 dark:ring-white/10">{plan.proposal.code}</pre>
          <div>
            <p className="mb-1 text-base font-semibold text-zinc-700 dark:text-zinc-300">Salida del programa correcto</p>
            <pre className="overflow-x-auto rounded-md bg-zinc-100 p-3 font-(family-name:--font-codigo) [font-variant-ligatures:none] text-base text-zinc-900 ring-1 ring-zinc-200 dark:bg-white/[0.06] dark:text-zinc-100 dark:ring-white/[0.07]">
              {plan.proposal.expectedOutput}
            </pre>
          </div>
          <p className="rounded-md bg-violet-50 p-4 text-lg text-zinc-900 ring-1 ring-violet-200 dark:bg-violet-400/10 dark:text-zinc-100 dark:ring-violet-400/30">
            <span className="font-semibold">Por qué este ejercicio:</span> {plan.proposal.reason}
          </p>

          <div className="flex flex-col gap-2">
            <label htmlFor="manana-notas" className="text-lg font-semibold text-zinc-950 dark:text-zinc-50">
              Tus cambios y notas
            </label>
            <textarea
              id="manana-notas"
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
                if (feedback.kind === "saved") setFeedback({ kind: "idle" });
              }}
              rows={4}
              placeholder="Por ejemplo: cambiar range(2, 5) por range(1, 4), o hacerlo en parejas."
              className="w-full rounded-md bg-white p-3 text-lg text-zinc-950 ring-1 ring-zinc-300 focus:outline-none focus:ring-2 focus:ring-violet-700 dark:focus:ring-violet-400 dark:bg-[#1b1c20] dark:text-zinc-50 dark:ring-white/10"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Boton
              type="button"
              inactive={busy || (plan.status === "approved" && !dirty)}
              onClick={() => decide("approved")}
              className="rounded-md bg-emerald-700 px-4 py-2 text-lg font-semibold text-white hover:bg-emerald-800 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
            >
              {plan.status === "approved" && dirty ? "Guardar y mantener aprobado" : "Aprobar"}
            </Boton>
            <Boton
              type="button"
              inactive={busy || (plan.status === "draft" && !dirty)}
              onClick={() => decide("draft")}
              className="rounded-md bg-white px-4 py-2 text-lg font-semibold text-zinc-900 ring-1 ring-zinc-400 hover:bg-zinc-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 dark:bg-[#1b1c20] dark:text-zinc-100 dark:ring-white/20 dark:hover:bg-white/[0.04]"
            >
              {plan.status === "draft" ? "Guardar borrador" : "Volver a borrador"}
            </Boton>
            <Boton
              type="button"
              inactive={busy || (plan.status === "discarded" && !dirty)}
              onClick={() => decide("discarded")}
              className="rounded-md bg-white px-4 py-2 text-lg font-semibold text-red-800 ring-1 ring-red-700 hover:bg-red-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 dark:bg-[#1b1c20] dark:text-red-300 dark:ring-red-400 dark:hover:bg-red-400/10"
            >
              Descartar
            </Boton>
            <span className="text-base text-zinc-700 dark:text-zinc-300" role="status">
              {dirty ? "Cambios sin guardar" : feedback.kind === "saved" ? `Guardado como ${STATUS_STYLE[feedback.status].label.toLowerCase()}` : ""}
            </span>
            {!dirty && feedback.kind === "saved" && feedback.status === "approved" && <Kodee pose="saltando-2" size="sm" />}
          </div>
        </article>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Boton
          type="button"
          inactive={busy}
          onClick={propose}
          className={
            plan === null
              ? "rounded-md bg-violet-700 px-4 py-2 text-lg font-semibold text-white hover:bg-violet-800 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
              : "rounded-md bg-white px-3 py-1.5 text-base font-semibold text-violet-800 ring-1 ring-violet-700 hover:bg-violet-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 dark:bg-[#1b1c20] dark:text-violet-300 dark:ring-violet-400 dark:hover:bg-violet-400/10"
          }
        >
          {plan === null ? "Proponer calentamiento" : "Pedir otra propuesta"}
        </Boton>
        {feedback.kind === "busy" && feedback.what === "propose" && (
          <span className="inline-flex items-center gap-2 text-base text-zinc-700 dark:text-zinc-300" role="status">
            <Kodee pose="corriendo-2" size="sm" />
            El Analista está preparando la propuesta…
          </span>
        )}
      </div>
      {feedback.kind === "notice" && (
        <p className="rounded-md bg-amber-50 p-4 text-lg text-amber-950 ring-1 ring-amber-300 dark:bg-amber-400/10 dark:text-amber-100 dark:ring-amber-400/40" role="status">
          {feedback.message}
        </p>
      )}
      {feedback.kind === "error" && (
        <p className="rounded-md bg-red-50 p-4 text-lg text-red-800 ring-1 ring-red-200 dark:bg-red-400/10 dark:text-red-300 dark:ring-red-400/30" role="alert">
          {feedback.message}
        </p>
      )}
    </section>
  );
}
