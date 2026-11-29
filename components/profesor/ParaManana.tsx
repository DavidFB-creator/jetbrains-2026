"use client";

import { TextoConCodigo } from "@/components/ui/texto-con-codigo";
import { BOTON_PELIGRO, BOTON_PRIMARIO, BOTON_SECUNDARIO, CAMPO, ETIQUETA, TONO } from "@/components/ui/estilos";
import { useState } from "react";
import { Kodee } from "@/components/ui/kodee";
import type { PlanStatus, SavedPlan } from "@/lib/clase/para-manana";
import type { ExerciseType } from "@/lib/types";
import { Boton } from "./Boton";
import { Seccion } from "./Seccion";
import { noteSession } from "./sesion";
import { useT } from "@/lib/i18n/cliente";
import type { Clave } from "@/lib/i18n/tipos";

const TYPE_LABEL: Record<ExerciseType, Clave> = {
  fix: "profesor.manana.tipo.fix",
  predict: "profesor.manana.tipo.predict",
  parsons: "profesor.manana.tipo.parsons",
};

const STATUS_STYLE: Record<PlanStatus, { label: Clave; className: string }> = {
  draft: { label: "profesor.manana.estado.draft", className: TONO.aviso },
  approved: { label: "profesor.manana.estado.approved", className: TONO.exito },
  discarded: { label: "profesor.manana.estado.discarded", className: TONO.neutro },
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
    throw new ApiError(typeof message === "string" ? message : "", res.status);
  }
  return data;
}

/** «Para mañana»: the Analista drafts a warm-up; the teacher edits it and approves or discards it. */
export function ParaManana({ initial }: { initial: SavedPlan | null }) {
  const t = useT();
  const mensaje = (e: unknown) => (e as Error).message || t("profesor.comun.sinConexionServidor");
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
      setFeedback(err.status === 422 ? { kind: "notice", message: mensaje(err) } : { kind: "error", message: mensaje(err) });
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
      setFeedback({ kind: "error", message: mensaje(e) });
    }
  }

  const dirty = plan !== null && notes.trim() !== (plan.teacherNotes ?? "");

  return (
    // Folded (#241): it is for the end of the class.
    <Seccion
      id="manana-titulo"
      plegable
      titulo={t("profesor.secciones.manana")}
      ayuda={t("profesor.manana.ayuda")}
    >

      {plan && (
        <article className="flex flex-col gap-4 rounded-lg bg-zinc-50 p-5">
          <div className="flex flex-wrap items-center gap-3">
            <span className={`${ETIQUETA} text-sm ${STATUS_STYLE[plan.status].className}`}>
              {t(STATUS_STYLE[plan.status].label)}
            </span>
            <span className="text-base font-medium text-zinc-700">{t(TYPE_LABEL[plan.proposal.type])}</span>
          </div>
          <h3 className="text-2xl font-bold text-zinc-950">{plan.proposal.title}</h3>
          <p className="text-lg text-zinc-900">
            <TextoConCodigo>{plan.proposal.statement}</TextoConCodigo>
          </p>
          <pre className="overflow-x-auto rounded-md border border-zinc-300 bg-white p-4 font-(family-name:--font-codigo) [font-variant-ligatures:none] text-lg text-zinc-900">{plan.proposal.code}</pre>
          <div>
            <p className="mb-1 text-base font-semibold text-zinc-700">{t("profesor.manana.salida")}</p>
            <pre className="overflow-x-auto rounded-md bg-zinc-100 p-3 font-(family-name:--font-codigo) [font-variant-ligatures:none] text-base text-zinc-900 ring-1 ring-zinc-200">
              {plan.proposal.expectedOutput}
            </pre>
          </div>
          <p className="text-lg text-zinc-900">
            <span className="font-semibold">{t("profesor.manana.porQue")}</span> {plan.proposal.reason}
          </p>

          <div className="flex flex-col gap-2">
            <label htmlFor="manana-notas" className="text-lg font-semibold text-zinc-950">
              {t("profesor.manana.notas")}
            </label>
            <textarea
              id="manana-notas"
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
                if (feedback.kind === "saved") setFeedback({ kind: "idle" });
              }}
              rows={4}
              placeholder={t("profesor.manana.ejemplo")}
              className={`${CAMPO} w-full text-lg`}
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Boton
              type="button"
              inactive={busy || (plan.status === "approved" && !dirty)}
              onClick={() => decide("approved")}
              className={`${BOTON_PRIMARIO} px-3 py-1.5 text-base`}
            >
              {plan.status === "approved" && dirty ? t("profesor.manana.guardarAprobado") : t("profesor.manana.aprobar")}
            </Boton>
            <Boton
              type="button"
              inactive={busy || (plan.status === "draft" && !dirty)}
              onClick={() => decide("draft")}
              className={`${BOTON_SECUNDARIO} px-3 py-1.5 text-base`}
            >
              {plan.status === "draft" ? t("profesor.manana.guardarBorrador") : t("profesor.manana.volverBorrador")}
            </Boton>
            <Boton
              type="button"
              inactive={busy || (plan.status === "discarded" && !dirty)}
              onClick={() => decide("discarded")}
              className={`${BOTON_PELIGRO} px-3 py-1.5 text-base`}
            >
              {t("profesor.manana.descartar")}
            </Boton>
            <span className="text-base text-zinc-700" role="status">
              {dirty ? t("profesor.explicaciones.sinGuardar") : feedback.kind === "saved" ? t("profesor.manana.guardadoComo", { estado: t(STATUS_STYLE[feedback.status].label).toLowerCase() }) : ""}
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
              ? "rounded-md bg-sky-700 px-4 py-2 text-lg font-semibold text-white hover:bg-sky-800 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
              : "rounded-md bg-white px-3 py-1.5 text-base font-semibold text-sky-800 ring-1 ring-sky-700 hover:bg-sky-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
          }
        >
          {plan === null ? t("profesor.manana.proponer") : t("profesor.manana.otra")}
        </Boton>
        {feedback.kind === "busy" && feedback.what === "propose" && (
          <span className="inline-flex items-center gap-2 text-base text-zinc-700" role="status">
            <Kodee pose="corriendo-2" size="sm" />
            {t("profesor.manana.preparando")}
          </span>
        )}
      </div>
      {feedback.kind === "notice" && (
        <p className="rounded-md bg-amber-50 p-4 text-lg text-amber-950 ring-1 ring-amber-300" role="status">
          {feedback.message}
        </p>
      )}
      {feedback.kind === "error" && (
        <p className="rounded-md bg-red-50 p-4 text-lg text-red-800 ring-1 ring-red-200" role="alert">
          {feedback.message}
        </p>
      )}
    </Seccion>
  );
}
