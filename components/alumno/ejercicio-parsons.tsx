"use client";

import { useCallback, useEffect, useId, useRef, useState, type DragEvent } from "react";
import type { PublicExercise } from "@/lib/types";
import {
  buildProgram,
  changeIndent,
  INDENT,
  initialLines,
  MAX_INDENT_LEVEL,
  moveLine,
  type ParsonsLine,
} from "./parsons";
import { FOCO } from "./estilos";
import { BotonComprobar, ResultadoPanel, SalidaEsperada } from "./resultado-panel";
import { useComprobar } from "./use-comprobar";

type Props = {
  exercise: Extract<PublicExercise, { type: "parsons" }>;
  nextExerciseId: string | null;
};

type Action = "up" | "down" | "outdent" | "indent";

/** «Ordena las líneas»: put the lines in order and indent them, by dragging or with the buttons. */
export function EjercicioParsons({ exercise, nextExerciseId }: Props) {
  const [lines, setLines] = useState(() => initialLines(exercise.lines));
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dropAt, setDropAt] = useState<number | null>(null);
  const { check, checking, loading, verdict, notice } = useComprobar(exercise);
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
    const position = next.findIndex((item) => item.id === line.id);
    setAnnouncement(
      action === "up" || action === "down"
        ? `«${line.text}» ahora es la línea ${position + 1} de ${next.length}.`
        : `«${line.text}»: ${indentText(next[position].indent)}.`,
    );
  }

  function onDrop(event: DragEvent, index: number) {
    event.preventDefault();
    if (dragFrom !== null) setLines(moveLine(lines, dragFrom, index));
    setDragFrom(null);
    setDropAt(null);
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <p id={helpId} className="text-xs text-zinc-500 dark:text-zinc-400">
          Arrastra las líneas para ordenarlas, o usa ↑ ↓ para moverlas y ← → para la sangría.
        </p>
        <ol aria-label="Líneas del programa" aria-describedby={helpId} className="flex flex-col gap-1">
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
              // Code first, whole: when it and the buttons do not fit on one line, the buttons wrap below.
              className={`flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border bg-white px-2 py-1.5 dark:bg-zinc-900 ${
                dropAt === index && dragFrom !== index
                  ? "border-indigo-500"
                  : "border-zinc-200 dark:border-zinc-800"
              } ${dragFrom === index ? "opacity-50" : ""}`}
            >
              <span className="flex max-w-full grow items-center gap-2">
                <span aria-hidden className="shrink-0 cursor-grab select-none px-1 text-zinc-400">
                  ⠿
                </span>
                <code className="overflow-x-auto font-mono text-sm whitespace-pre">
                  {/* Screen readers skip the spaces: say the indentation in words. */}
                  {line.indent > 0 && <span className="sr-only">({indentText(line.indent)}) </span>}
                  <span aria-hidden>{INDENT.repeat(line.indent)}</span>
                  {line.text}
                </code>
              </span>
              <span className="ml-auto flex shrink-0 gap-1">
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
            </li>
          ))}
        </ol>
        <p role="status" className="sr-only">
          {announcement}
        </p>
      </div>

      <SalidaEsperada text={exercise.expectedOutput} />
      <BotonComprobar onClick={() => check(buildProgram(lines))} checking={checking} loading={loading} />

      <div aria-live="polite" className="flex flex-col gap-3">
        {/* A wrong order shows what the program printed; the expected output is already above. */}
        {verdict && <ResultadoPanel verdict={verdict} nextExerciseId={nextExerciseId} />}
        {notice && (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {notice}
          </p>
        )}
      </div>
    </div>
  );
}

function indentText(indent: number): string {
  if (indent === 0) return "sin sangría";
  return indent === 1 ? "1 nivel de sangría" : `${indent} niveles de sangría`;
}

const OPPOSITE: Record<Action, Action> = { up: "down", down: "up", indent: "outdent", outdent: "indent" };

const BUTTON: Record<Action, { symbol: string; label: string }> = {
  outdent: { symbol: "←", label: "Quitar sangría a" },
  indent: { symbol: "→", label: "Añadir sangría a" },
  up: { symbol: "↑", label: "Subir" },
  down: { symbol: "↓", label: "Bajar" },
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
  const key = `${line.id}:${action}`;
  return (
    <button
      type="button"
      ref={(element) => register(key, element)}
      onClick={onClick}
      disabled={disabled}
      aria-label={`${BUTTON[action].label} «${line.text}»`}
      title={`${BUTTON[action].label} la línea`}
      className={`h-8 w-8 rounded-md text-zinc-600 hover:bg-zinc-100 disabled:opacity-30 dark:text-zinc-300 dark:hover:bg-zinc-800 ${FOCO}`}
    >
      {BUTTON[action].symbol}
    </button>
  );
}
