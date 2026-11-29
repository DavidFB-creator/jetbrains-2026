"use client";

import { useT } from "@/lib/i18n/cliente";
import type { Clave, T } from "@/lib/i18n/tipos";
import { useCallback, useEffect, useId, useRef, useState, type DragEvent } from "react";
import type { PublicExercise } from "@/lib/types";
import {
  blockOf,
  buildProgram,
  changeIndent,
  initialLines,
  MAX_INDENT_LEVEL,
  moveLine,
  type ParsonsLine,
} from "./parsons";
import { CODIGO, FOCO } from "@/components/ui/estilos";
import { BotonComprobar, ResultadoPanel, SalidaEsperada, Tecla } from "./resultado-panel";
import { useComprobar } from "./use-comprobar";
import { useVerAlAparecer } from "./use-ver-al-aparecer";

import type { KodeePose } from "@/components/ui/kodee";

type Props = {
  exercise: Extract<PublicExercise, { type: "parsons" }>;
  nextExerciseId: string | null;
  /** Kodee next to a correct answer (#197). */
  kodeeAcierto?: KodeePose;
};

type Action = "up" | "down" | "outdent" | "indent";

/** «Ordena las líneas»: put the lines in order and indent them, by dragging or with the buttons. */
export function EjercicioParsons({ exercise, nextExerciseId, kodeeAcierto }: Props) {
  const t = useT();
  // Frozen at mount (#197): after a correct answer the page refreshes and this exercise already
  // counts as solved, which would turn «the first one» into an ordinary Happy.
  const [kodee] = useState(kodeeAcierto);
  const [lines, setLines] = useState(() => initialLines(exercise.lines));
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dropAt, setDropAt] = useState<number | null>(null);
  const { check, checking, loading, verdict, notice } = useComprobar(exercise);
  const resultRef = useVerAlAparecer<HTMLDivElement>(verdict);
  const helpId = useId();
  // What the last button did, for screen readers: the focus stays on the same button, so nothing else is said.
  const [announcement, setAnnouncement] = useState("");

  // Keep keyboard focus on the button that was pressed, even when its line moves.
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const [focusTarget, setFocusTarget] = useState<string | null>(null);
  const register = useCallback((key: string, element: HTMLButtonElement | null) => {
    if (element) buttons.current.set(key, element);
    else buttons.current.delete(key);
  }, []);
  useEffect(() => {
    if (!focusTarget) return;
    const target = buttons.current.get(focusTarget);
    if (target && !target.disabled) return target.focus();
    // At the top, bottom or indentation limit the button turns off: focus its opposite.
    const [id, action] = focusTarget.split(":") as [string, Action];
    buttons.current.get(`${id}:${OPPOSITE[action]}`)?.focus();
  }, [focusTarget, lines]);

  function act(index: number, action: Action) {
    const line = lines[index];
    const next =
      action === "up"
        ? moveLine(lines, index, index - 1)
        : action === "down"
          ? moveLine(lines, index, index + 1)
          : changeIndent(lines, index, action === "indent" ? 1 : -1);
    setLines(next);
    setFocusTarget(`${line.id}:${action}`);
    // Where the line is now and in which block, the same for the four buttons (#291):
    // «"cromos = cromos + 6": line 3 of 4, inside "for pagina in range(1, 4):"».
    const position = next.findIndex((item) => item.id === line.id);
    const block = blockOf(next, position);
    setAnnouncement(
      t("alumno.parsons.posicion", {
        linea: line.text,
        n: position + 1,
        total: next.length,
        lloc: block ? t("alumno.parsons.dins", { bloc: block.text }) : indentText(next[position].indent, t),
      }),
    );
  }

  function onDrop(event: DragEvent, index: number) {
    event.preventDefault();
    if (dragFrom !== null) setLines(moveLine(lines, dragFrom, index));
    setDragFrom(null);
    setDropAt(null);
  }

  return (
    // Ctrl + Enter (⌘ + Enter) on any line button checks, like in the other exercises.
    <div
      className="flex flex-col gap-4 sm:gap-5"
      onKeyDown={(event) => {
        if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
          event.preventDefault();
          if (!checking && !loading) void check(buildProgram(lines));
        }
      }}
    >
      <div className="flex flex-col gap-1.5 sm:gap-2">
        <p id={helpId} className="text-xs text-zinc-600">
          {/* On touch screens lines cannot be dragged: only the buttons. */}
          <span className="hidden sm:inline">{t("alumno.parsons.arrastra")}</span>
          <span className="sm:hidden">{t("alumno.parsons.usa")}</span> {t("alumno.parsons.flechas")}
          {/* The shortcut, only for screen readers (#289). */}
          <span className="sr-only">
            {" "}
            <Tecla>Ctrl</Tecla> + <Tecla>Enter</Tecla> {t("alumno.fix.teclas.comprueba")}
          </span>
        </p>
        <ol aria-label={t("alumno.parsons.lineas")} aria-describedby={helpId} className="flex flex-col gap-1.5 sm:gap-2">
          {lines.map((line, index) => (
            <li
              key={line.id}
              draggable
              onDragStart={(event) => {
                setDragFrom(index);
                event.dataTransfer.effectAllowed = "move";
              }}
              onDragOver={(event) => {
                event.preventDefault();
                setDropAt(index);
              }}
              onDragLeave={() => setDropAt((current) => (current === index ? null : current))}
              onDrop={(event) => onDrop(event, index)}
              onDragEnd={() => {
                setDragFrom(null);
                setDropAt(null);
              }}
              // #291: on phones the code goes on top, whole, and the big buttons under it; from sm, one row.
              className={`flex flex-col gap-1.5 rounded-lg border bg-white px-2 py-2 transition-colors sm:flex-row sm:items-center sm:gap-3 sm:py-1.5 ${
                dropAt === index && dragFrom !== index
                  ? "border-sky-500 ring-3 ring-sky-500/20"
                  : "border-zinc-200 hover:border-zinc-300"
              } ${dragFrom === index ? "opacity-50" : ""}`}
            >
              <span className="flex min-w-0 grow items-stretch gap-1.5">
                {/* The number, like in the editor. The list already says it to screen readers. */}
                <span aria-hidden className={`w-5 shrink-0 self-center text-right text-xs text-zinc-400 select-none ${CODIGO}`}>
                  {index + 1}
                </span>
                <span aria-hidden className="shrink-0 cursor-grab self-center px-0.5 text-zinc-400 select-none max-sm:hidden">
                  ⠿
                </span>
                {/* The indentation as steps: one column per level, with the editor's dashed guide. */}
                {Array.from({ length: line.indent }, (_, level) => (
                  <span key={level} aria-hidden data-guia className="ml-1 w-4 shrink-0 border-l-2 border-dashed border-sky-300 sm:w-5" />
                ))}
                <code
                  className={`min-w-0 self-center rounded-md bg-zinc-50 px-2 py-1 text-[13px] break-words whitespace-pre-wrap ring-1 ring-zinc-200 sm:text-sm ${CODIGO}`}
                >
                  {/* Screen readers do not see the steps: say the indentation in words. */}
                  {line.indent > 0 && <span className="sr-only">({indentText(line.indent, t)}) </span>}
                  {line.text}
                </code>
              </span>
              {/* Indentation on the left, moving on the right: two groups that do not get mixed up. */}
              <span className="flex shrink-0 items-center justify-between gap-3 pl-6.5 sm:pl-0">
                <span className="flex gap-1.5 sm:gap-1">
                  <BotonLinea
                    line={line}
                    action="outdent"
                    disabled={line.indent === 0}
                    onClick={() => act(index, "outdent")}
                    register={register}
                  />
                  <BotonLinea
                    line={line}
                    action="indent"
                    disabled={line.indent === MAX_INDENT_LEVEL}
                    onClick={() => act(index, "indent")}
                    register={register}
                  />
                </span>
                <span className="flex gap-1.5 sm:gap-1">
                  <BotonLinea
                    line={line}
                    action="up"
                    disabled={index === 0}
                    onClick={() => act(index, "up")}
                    register={register}
                  />
                  <BotonLinea
                    line={line}
                    action="down"
                    disabled={index === lines.length - 1}
                    onClick={() => act(index, "down")}
                    register={register}
                  />
                </span>
              </span>
            </li>
          ))}
        </ol>
        <p role="status" className="sr-only">
          {announcement}
        </p>
      </div>

      <SalidaEsperada text={exercise.expectedOutput} />
      <BotonComprobar onClick={() => check(buildProgram(lines))} checking={checking} loading={loading} atajo />

      {/* Empty (before the first «Comprobar»), out of the flow: no gap under the button (#289). */}
      <div ref={resultRef} aria-live="polite" className="flex scroll-mb-6 flex-col gap-3 empty:absolute">
        {/* A wrong order is compared line by line with the expected output, which is already above. */}
        {verdict && (
          <ResultadoPanel
            exerciseId={exercise.id}
            verdict={verdict}
            expectedOutput={exercise.expectedOutput}
            nextExerciseId={nextExerciseId}
            kodeeAcierto={kodee}
          />
        )}
        {notice && (
          <p role="alert" className="text-sm text-red-600">
            {notice}
          </p>
        )}
      </div>
    </div>
  );
}

function indentText(indent: number, t: T): string {
  if (indent === 0) return t("alumno.parsons.sinSangria");
  return indent === 1 ? t("alumno.parsons.unNivel") : t("alumno.parsons.niveles", { n: indent });
}

const OPPOSITE: Record<Action, Action> = { up: "down", down: "up", indent: "outdent", outdent: "indent" };

// The labels are keys of lib/i18n (#272): «Subir «for i in range(3):»» and «Subir la línea».
const BUTTON: Record<Action, { symbol: string; aria: Clave; title: Clave }> = {
  outdent: { symbol: "←", aria: "alumno.parsons.boton.outdent.aria", title: "alumno.parsons.boton.outdent.title" },
  indent: { symbol: "→", aria: "alumno.parsons.boton.indent.aria", title: "alumno.parsons.boton.indent.title" },
  up: { symbol: "↑", aria: "alumno.parsons.boton.up.aria", title: "alumno.parsons.boton.up.title" },
  down: { symbol: "↓", aria: "alumno.parsons.boton.down.aria", title: "alumno.parsons.boton.down.title" },
};

function BotonLinea({
  line,
  action,
  disabled,
  onClick,
  register,
}: {
  line: ParsonsLine;
  action: Action;
  disabled: boolean;
  onClick: () => void;
  register: (key: string, element: HTMLButtonElement | null) => void;
}) {
  const t = useT();
  const key = `${line.id}:${action}`;
  return (
    <button
      type="button"
      ref={(element) => register(key, element)}
      onClick={onClick}
      disabled={disabled}
      aria-label={t(BUTTON[action].aria, { linea: line.text })}
      title={t(BUTTON[action].title)}
      className={`grid size-11 place-items-center rounded-lg border text-lg font-bold transition-colors sm:size-9 sm:text-base ${
        action === "indent" || action === "outdent"
          ? "border-sky-400 bg-sky-50 text-sky-900 hover:bg-sky-100"
          : "border-zinc-400 bg-white text-zinc-900 hover:bg-zinc-100"
      } disabled:cursor-not-allowed disabled:border-zinc-300 disabled:bg-zinc-50 disabled:text-zinc-500 disabled:hover:bg-zinc-50 ${FOCO}`}
    >
      {BUTTON[action].symbol}
    </button>
  );
}
