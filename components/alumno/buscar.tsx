"use client";

import { BotonCerrar } from "@/components/ui/boton-cerrar";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { ExerciseType } from "@/lib/types";
import { CABECERA_ISLA, FOCO, TITULO_ISLA } from "@/components/ui/estilos";
import { IconoBuscar, IconoCheck } from "@/components/ui/iconos";
import { useT } from "@/lib/i18n/cliente";
import type { T } from "@/lib/i18n/tipos";
import { TIPOS } from "./tipos";

export type EjercicioBuscable = { id: string; title: string; type: ExerciseType; solved: boolean };

/** Lower case and without accents: «predice» finds «Predice la salida», «atras» finds «Cuenta atrás». */
const normalizar = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** Exercises whose title or kind contain every word typed, in the list's order. The kind in `t`'s language (#272). */
export function filtrarEjercicios(exercises: EjercicioBuscable[], query: string, t: T): EjercicioBuscable[] {
  const words = normalizar(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return exercises;
  return exercises.filter((exercise) => {
    const text = normalizar(`${exercise.title} ${t(TIPOS[exercise.type].label)} ${t(TIPOS[exercise.type].short)}`);
    return words.every((word) => text.includes(word));
  });
}

/**
 * «Buscar en todas partes», like JetBrains IDEs: press Shift twice (or Ctrl + K,
 * or the button) and jump to any exercise by typing part of its name. A native
 * <dialog>: it keeps the focus inside and closes with Esc.
 */
export function BuscarEjercicio({ exercises }: { exercises: EjercicioBuscable[] }) {
  const t = useT();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const before = useRef<HTMLElement | null>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const id = useId();
  const results = useMemo(() => filtrarEjercicios(exercises, query, t), [exercises, query, t]);

  const abrirDialogo = useCallback(() => {
    if (!dialog.current || dialog.current.open) return;
    before.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setQuery("");
    setActive(0);
    dialog.current.showModal();
  }, []);

  function ir(exerciseId: string) {
    dialog.current?.close();
    router.push(`/alumno?ejercicio=${encodeURIComponent(exerciseId)}`);
  }

  // Shift, Shift (nothing in between, quickly) or Ctrl/⌘ + K, anywhere on the page.
  useEffect(() => {
    let lastShift = 0; // when the last clean Shift press ended
    let dirty = false; // another key, or a held Shift, during the current Shift press
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "k" && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        abrirDialogo();
        return;
      }
      if (event.key === "Shift") {
        // Each Shift press starts clean, whatever was typed before it.
        dirty = event.repeat;
      } else {
        dirty = true; // Shift + a letter is a capital, not half of Shift Shift
        lastShift = 0;
      }
    }
    function onKeyUp(event: globalThis.KeyboardEvent) {
      if (event.key !== "Shift") return;
      if (dirty) {
        lastShift = 0;
      } else if (lastShift > 0 && event.timeStamp - lastShift < 450) {
        lastShift = 0;
        abrirDialogo();
      } else {
        lastShift = event.timeStamp;
      }
      dirty = false;
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [abrirDialogo]);

  function onInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (results.length === 0) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((current) => (current + step + results.length) % results.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const chosen = results[Math.min(active, results.length - 1)];
      if (chosen) ir(chosen.id);
    }
  }

  const activeIndex = Math.min(active, results.length - 1);

  return (
    <>
      <button
        type="button"
        onClick={abrirDialogo}
        aria-keyshortcuts="Control+K Meta+K"
        aria-label={t("alumno.buscar.boton")}
        className={`flex h-8 shrink-0 items-center gap-2 rounded-md border border-zinc-300 px-2 text-sm text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-950 ${FOCO}`}
      >
        <IconoBuscar className="size-4" />
        <span aria-hidden className="hidden lg:inline">
          {t("alumno.buscar.corto")}
        </span>
        <kbd aria-hidden className="hidden rounded border border-white/20 px-1 font-sans text-[11px] lg:inline">
          ⇧⇧
        </kbd>
      </button>

      <dialog
        ref={dialog}
        aria-labelledby={`${id}-titulo`}
        onClose={() => before.current?.focus()}
        className="m-auto mt-[12vh] w-[min(34rem,calc(100%-2rem))] overflow-hidden rounded-xl border border-zinc-300/70 bg-white p-0 text-zinc-900 shadow-2xl shadow-black/30 backdrop:bg-black/40"
      >
        <div className={CABECERA_ISLA}>
          <h2 id={`${id}-titulo`} className={TITULO_ISLA}>
            {t("alumno.buscar.titulo")}
          </h2>
          {/* Esc still closes it (the dialog does that by itself); the X is for the mouse. */}
          <BotonCerrar etiqueta={t("alumno.cerrar")} onClick={() => dialog.current?.close()} pequeno className="-my-1" />
        </div>
        <div className="flex items-center gap-2 border-b border-zinc-200 px-4 py-3">
          <IconoBuscar className="size-4 shrink-0 text-zinc-600" />
          <input
            autoFocus
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={onInputKeyDown}
            role="combobox"
            aria-expanded="true"
            aria-controls={`${id}-lista`}
            aria-autocomplete="list"
            aria-activedescendant={activeIndex >= 0 ? `${id}-opcion-${activeIndex}` : undefined}
            aria-label={t("alumno.buscar.campo")}
            placeholder={`${t("alumno.buscar.campo")}…`}
            className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-zinc-500"
          />
        </div>
        <ul id={`${id}-lista`} role="listbox" aria-label={t("alumno.lista.titulo")} className="max-h-80 overflow-y-auto p-2">
          {results.map((exercise, index) => {
            const tipo = TIPOS[exercise.type];
            const number = exercises.indexOf(exercise) + 1;
            return (
              <li
                key={exercise.id}
                id={`${id}-opcion-${index}`}
                role="option"
                aria-selected={index === activeIndex}
                onClick={() => ir(exercise.id)}
                onMouseMove={() => setActive(index)}
                className={`flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 ${
                  index === activeIndex ? "bg-sky-50" : ""
                }`}
              >
                {/* Like the exercise list: just the number (a tick once solved), no type icons. */}
                <span
                  aria-hidden
                  className={`flex size-6 shrink-0 items-center justify-center text-sm tabular-nums ${
                    exercise.solved ? "text-emerald-700" : "font-semibold text-zinc-600"
                  }`}
                >
                  {exercise.solved ? <IconoCheck className="size-4" /> : number}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-sm font-semibold">{exercise.title}</span>
                  <span className="text-xs text-zinc-600">
                    {/* The same words as the exercise list («Arreglar», «Predir»…); the tick says solved. */}
                    {t(tipo.short)}
                  </span>
                </span>
              </li>
            );
          })}
          {results.length === 0 && (
            <li role="presentation" className="px-2.5 py-6 text-center text-sm text-zinc-600">
              {t("alumno.buscar.ninguno", { texto: query })}
            </li>
          )}
        </ul>
        <p className="border-t border-zinc-200 px-4 py-2 text-xs text-zinc-600">
          <kbd className="font-sans font-semibold">↑ ↓</kbd> · <kbd className="font-sans font-semibold">Ctrl + K</kbd>
        </p>
      </dialog>
    </>
  );
}
