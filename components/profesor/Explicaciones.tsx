"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Kodee } from "@/components/ui/kodee";
import type { SavedExplanation } from "@/lib/clase/explicaciones";
import type { ExplanationStyle, MisconceptionId } from "@/lib/types";
import { Boton } from "./Boton";
import { noteSession } from "./sesion";

const STYLE_LABEL: Record<ExplanationStyle, string> = {
  analogia: "Analogía",
  dibujo: "Dibujo",
  ejemplo: "Ejemplo",
};

type Request = { kind: "idle" } | { kind: "busy"; what: "propose" | "save" } | { kind: "error"; message: string };

async function send(method: "POST" | "PATCH", body: unknown): Promise<unknown> {
  const res = await fetch("/api/clase/explicaciones", {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  noteSession(res);
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const message = (data as { error?: unknown } | null)?.error;
    throw new Error(typeof message === "string" ? message : "No se ha podido conectar con el servidor.");
  }
  return data;
}

/**
 * Alternative explanations for one group. The AI proposes; nothing is chosen
 * until the teacher clicks, and the teacher can edit the chosen text.
 */
export function Explicaciones({ category, initial }: { category: MisconceptionId; initial?: SavedExplanation }) {
  const [proposal, setProposal] = useState<SavedExplanation | null>(initial ?? null);
  const [draft, setDraft] = useState(() => chosenText(initial ?? null));
  const [request, setRequest] = useState<Request>({ kind: "idle" });
  const [saved, setSaved] = useState(false);
  const busy = request.kind === "busy";
  // «Elegir esta» and «Volver al texto original» disappear once saved: the focus
  // then goes to the text of the chosen explanation (#134). Bumped after those saves.
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const [focusEditor, setFocusEditor] = useState(0);
  useEffect(() => {
    if (focusEditor > 0) editorRef.current?.focus();
  }, [focusEditor]);

  async function propose() {
    setRequest({ kind: "busy", what: "propose" });
    setSaved(false);
    try {
      const data = (await send("POST", { category })) as Pick<SavedExplanation, "id" | "options">;
      setProposal({ id: data.id, category, options: data.options, chosenIndex: null, editedText: null });
      setDraft("");
      setRequest({ kind: "idle" });
    } catch (e) {
      setRequest({ kind: "error", message: (e as Error).message });
    }
  }

  async function save(chosenIndex: number, text?: string) {
    if (!proposal) return;
    const original = proposal.options[chosenIndex].text;
    const editedText = text !== undefined && text.trim() && text.trim() !== original ? text.trim() : undefined;
    setRequest({ kind: "busy", what: "save" });
    setSaved(false);
    try {
      await send("PATCH", { id: proposal.id, chosenIndex, editedText });
      const next = { ...proposal, chosenIndex, editedText: editedText ?? null };
      setProposal(next);
      setDraft(chosenText(next));
      setRequest({ kind: "idle" });
      setSaved(true);
      // Saved with a button that is gone now: choosing (no text) always is.
      if (text === undefined) setFocusEditor((n) => n + 1);
    } catch (e) {
      setRequest({ kind: "error", message: (e as Error).message });
    }
  }

  const chosen = proposal?.chosenIndex ?? null;
  const dirty = chosen !== null && draft.trim() !== chosenText(proposal).trim();

  return (
    <div className="flex flex-col gap-3 border-t border-zinc-200 pt-4 dark:border-white/[0.07]">
      <h3 className="text-lg font-semibold text-zinc-950 dark:text-zinc-50">Formas de volver a explicarlo</h3>

      {proposal === null ? (
        <p className="text-base text-zinc-700 dark:text-zinc-300">
          El Analista de clase puede proponer 2 o 3 explicaciones de estilos distintos. Ninguna queda elegida hasta
          que la elijas.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {proposal.options.map((option, i) => {
            const isChosen = chosen === i;
            return (
              <li
                key={i}
                className={`rounded-lg p-4 ${isChosen ? "bg-violet-50 ring-2 ring-violet-700 dark:bg-violet-400/10 dark:ring-violet-400" : "bg-zinc-50 ring-1 ring-zinc-200 dark:bg-[#131417] dark:ring-white/[0.07]"}`}
              >
                <div className="mb-2 flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-2 text-base font-bold uppercase tracking-wide text-violet-800 dark:text-violet-300">
                    {/* Kodee drawing, next to the «drawing» option (#212). */}
                    {option.style === "dibujo" && <Kodee pose="dibujando" size="sm" />}
                    {STYLE_LABEL[option.style]}
                  </span>
                  {isChosen ? (
                    <span className="rounded-full bg-violet-700 px-3 py-0.5 text-sm font-semibold text-white">
                      Elegida{proposal.editedText ? " · editada" : ""}
                    </span>
                  ) : (
                    <Boton
                      type="button"
                      inactive={busy}
                      onClick={() => save(i)}
                      className="rounded-md bg-white px-3 py-1 text-base font-semibold text-violet-800 ring-1 ring-violet-700 hover:bg-violet-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 dark:bg-[#1b1c20] dark:text-violet-300 dark:ring-violet-400 dark:hover:bg-violet-400/10"
                    >
                      Elegir esta
                    </Boton>
                  )}
                </div>

                {isChosen ? (
                  <form
                    className="flex flex-col gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void save(i, draft);
                    }}
                  >
                    <label className="sr-only" htmlFor={`explicacion-${category}`}>
                      Texto de la explicación elegida
                    </label>
                    <textarea
                      ref={editorRef}
                      id={`explicacion-${category}`}
                      value={draft}
                      onChange={(e) => {
                        setDraft(e.target.value);
                        setSaved(false);
                      }}
                      rows={editorRows(draft)}
                      className={`w-full rounded-md bg-white p-3 text-lg text-zinc-950 ring-1 ring-zinc-300 focus:outline-none focus:ring-2 focus:ring-violet-700 dark:focus:ring-violet-400 dark:bg-[#1b1c20] dark:text-zinc-50 dark:ring-white/10 ${option.style === "dibujo" ? "font-(family-name:--font-codigo) [font-variant-ligatures:none]" : ""}`}
                    />
                    <div className="flex flex-wrap items-center gap-3">
                      <Boton
                        type="submit"
                        inactive={busy || !dirty || !draft.trim()}
                        className="rounded-md bg-violet-700 px-4 py-1.5 text-base font-semibold text-white hover:bg-violet-800 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
                      >
                        Guardar cambios
                      </Boton>
                      {proposal.editedText && (
                        <Boton
                          type="button"
                          inactive={busy}
                          onClick={() => save(i)}
                          className="text-base font-medium text-violet-800 underline aria-disabled:cursor-not-allowed aria-disabled:opacity-50 dark:text-violet-300"
                        >
                          Volver al texto original
                        </Boton>
                      )}
                      <span className="text-base text-zinc-700 dark:text-zinc-300" role="status">
                        {dirty ? "Cambios sin guardar" : saved ? "Guardado" : ""}
                      </span>
                      {/* Explaining it to the class: draw it on the whiteboard (#201). */}
                      <Link
                        href="/profesor/pizarra"
                        className="ml-auto rounded text-base font-semibold text-violet-800 underline underline-offset-4 hover:text-violet-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700 dark:text-violet-300 dark:hover:text-violet-100 dark:focus-visible:outline-violet-400"
                      >
                        Explicarla en la pizarra
                      </Link>
                    </div>
                  </form>
                ) : (
                  <p
                    className={`whitespace-pre-wrap text-lg text-zinc-900 dark:text-zinc-100 ${option.style === "dibujo" ? "overflow-x-auto font-(family-name:--font-codigo) [font-variant-ligatures:none]" : ""}`}
                  >
                    {option.text}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Boton
          type="button"
          inactive={busy}
          onClick={propose}
          className={
            proposal === null
              ? "rounded-md bg-violet-700 px-4 py-2 text-lg font-semibold text-white hover:bg-violet-800 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
              : "rounded-md bg-white px-3 py-1.5 text-base font-semibold text-violet-800 ring-1 ring-violet-700 hover:bg-violet-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 dark:bg-[#1b1c20] dark:text-violet-300 dark:ring-violet-400 dark:hover:bg-violet-400/10"
          }
        >
          {proposal === null ? "Proponer explicaciones" : "Pedir otras propuestas"}
        </Boton>
        {request.kind === "busy" && request.what === "propose" && (
          <span className="inline-flex items-center gap-2 text-base text-zinc-700 dark:text-zinc-300" role="status">
            <Kodee pose="corriendo-2" size="sm" />
            El Analista está preparando las propuestas…
          </span>
        )}
      </div>
      {proposal !== null && chosen !== null && (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">Si pides otras propuestas, sustituyen a estas en pantalla, con la elección y los cambios incluidos.</p>
      )}
      {request.kind === "error" && (
        <p className="rounded-md bg-red-50 p-3 text-base text-red-800 ring-1 ring-red-200 dark:bg-red-400/10 dark:text-red-300 dark:ring-red-400/30" role="alert">
          {request.message}
        </p>
      )}
    </div>
  );
}

/**
 * Enough rows to read the whole chosen text without scrolling inside the box (#160): the
 * wrapped lines too, not only the line breaks (about 60 characters fit in a row).
 */
function editorRows(text: string): number {
  const lines = text.split("\n").reduce((n, line) => n + Math.max(1, Math.ceil(line.length / 60)), 0);
  return Math.min(14, Math.max(4, lines + 1));
}

function chosenText(proposal: SavedExplanation | null): string {
  if (!proposal || proposal.chosenIndex === null) return "";
  return proposal.editedText ?? proposal.options[proposal.chosenIndex]?.text ?? "";
}
