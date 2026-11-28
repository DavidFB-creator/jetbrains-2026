"use client";

import { indentWithTab } from "@codemirror/commands";
import { python } from "@codemirror/lang-python";
import { HighlightStyle, indentUnit, syntaxHighlighting } from "@codemirror/language";
import { tags } from "@lezer/highlight";
import { EditorState, Prec, StateField } from "@codemirror/state";
import { EditorView, gutter, GutterMarker, keymap } from "@codemirror/view";
import { basicSetup } from "codemirror";
import { useEffect, useRef } from "react";
import type { RunnerStatus } from "@/lib/pyodide";
import { EstadoPython, PestanaArchivo } from "./archivo";
import { compararCodigo, type Marca } from "./cambios";

/** A change marker in the gutter, like an IDE's version control: green new, blue changed, red deleted. */
class MarcaCambio extends GutterMarker {
  constructor(readonly tipo: Marca) {
    super();
  }
  eq(other: MarcaCambio) {
    return other.tipo === this.tipo;
  }
  toDOM() {
    const element = document.createElement("span");
    element.className = `cm-marca cm-marca-${this.tipo}`;
    return element;
  }
}

const MARCAS: Record<Marca, MarcaCambio> = {
  nueva: new MarcaCambio("nueva"),
  cambiada: new MarcaCambio("cambiada"),
  borrada: new MarcaCambio("borrada"),
};

/** The gutter with the student's changes against the exercise's original code. */
function marcasDeCambios(original: string) {
  const field = StateField.define<Map<number, Marca>>({
    create: (state) => compararCodigo(original, state.doc.toString()).marcas,
    update: (value, transaction) =>
      transaction.docChanged ? compararCodigo(original, transaction.state.doc.toString()).marcas : value,
  });
  return [
    field,
    gutter({
      class: "cm-cambios",
      lineMarker: (view, line) => {
        const marca = view.state.field(field).get(view.state.doc.lineAt(line.from).number);
        return marca ? MARCAS[marca] : null;
      },
      lineMarkerChange: (update) => update.docChanged,
    }),
  ];
}

// Inherit the page colours so the editor works in light and dark mode.
const theme = EditorView.theme({
  "&": { backgroundColor: "transparent", color: "inherit", fontSize: "14px" },
  "&.cm-focused": { outline: "none" },
  // JetBrains Mono (--font-codigo, set on the student page) for the code and the line numbers, without ligatures.
  ".cm-scroller": { fontFamily: "var(--font-codigo), ui-monospace, monospace", fontVariantLigatures: "none" },
  ".cm-content": { padding: "12px 0" },
  ".cm-gutters": { backgroundColor: "transparent", color: "var(--cm-gutter)", border: "none" },
  ".cm-activeLine, .cm-activeLineGutter": { backgroundColor: "rgba(127, 127, 127, 0.08)" },
  ".cm-cursor": { borderLeftColor: "currentColor" },
  ".cm-cambios": { width: "6px" },
  ".cm-cambios .cm-gutterElement": { display: "flex", alignItems: "stretch" },
  ".cm-marca": { display: "block", width: "3px", borderRadius: "1px" },
  ".cm-marca-nueva": { backgroundColor: "var(--cm-nueva)" },
  ".cm-marca-cambiada": { backgroundColor: "var(--cm-cambiada)" },
  ".cm-marca-borrada": { backgroundColor: "var(--cm-borrada)", height: "5px", alignSelf: "flex-start" },
});

// Syntax colours from CSS variables set on the editor's box (SYNTAX_COLOURS),
// one palette for light mode and one for dark: each one has at least 4.5:1
// contrast on its background (WCAG AA). CodeMirror's default ones are for
// light mode only, and one set of mid tones failed in both.
const highlight = HighlightStyle.define([
  { tag: [tags.keyword, tags.controlKeyword, tags.operatorKeyword], color: "var(--cm-keyword)" },
  { tag: [tags.number, tags.bool, tags.null], color: "var(--cm-number)" },
  { tag: [tags.string, tags.special(tags.string)], color: "var(--cm-string)" },
  { tag: tags.comment, color: "var(--cm-comment)", fontStyle: "italic" },
  { tag: [tags.function(tags.variableName), tags.standard(tags.variableName)], color: "var(--cm-function)" },
  { tag: [tags.definition(tags.variableName), tags.variableName], color: "inherit" },
]);

// Light: Tailwind 600–800 tones. Dark: 400 tones. The line numbers and the
// change markers too (markers: at least 3:1 against the editor, WCAG 1.4.11).
const SYNTAX_COLOURS =
  "[--cm-keyword:#7e22ce] [--cm-number:#92400e] [--cm-string:#166534] [--cm-comment:#52525b] [--cm-function:#1d4ed8] [--cm-gutter:#52525b] " +
  "[--cm-nueva:#16a34a] [--cm-cambiada:#2563eb] [--cm-borrada:#dc2626] " +
  "dark:[--cm-keyword:#c084fc] dark:[--cm-number:#fbbf24] dark:[--cm-string:#4ade80] dark:[--cm-comment:#a1a1aa] dark:[--cm-function:#60a5fa] dark:[--cm-gutter:#a1a1aa] " +
  "dark:[--cm-nueva:#4ade80] dark:[--cm-cambiada:#60a5fa] dark:[--cm-borrada:#f87171]";

type Props = {
  /** Code shown when the editor mounts. To start over with other code, remount with a new `key`. */
  initialCode: string;
  onChange: (code: string) => void;
  label: string;
  describedBy?: string;
  /** Ctrl + Enter (⌘ + Enter on a Mac): «Comprobar» without leaving the editor, like Run in an IDE. */
  onRun?: () => void;
  /** Python's state, shown in the tab like in an IDE. */
  estadoPython: RunnerStatus;
  /** Put the cursor in the editor when it mounts (after «Restaurar», which remounts it). */
  enfocar?: boolean;
};

/**
 * Python editor (CodeMirror). Tab indents; Esc and then Tab leaves the editor;
 * Ctrl + Enter runs. The gutter marks what the student changed from the original.
 */
export function EditorCodigo({ initialCode, onChange, label, describedBy, onRun, estadoPython, enfocar = false }: Props) {
  const parent = useRef<HTMLDivElement>(null);
  const onChangeRef = useRef(onChange);
  const onRunRef = useRef(onRun);

  useEffect(() => {
    onChangeRef.current = onChange;
    onRunRef.current = onRun;
  }, [onChange, onRun]);

  useEffect(() => {
    if (!parent.current) return;
    const attributes: Record<string, string> = { "aria-label": label };
    if (describedBy) attributes["aria-describedby"] = describedBy;

    const view = new EditorView({
      parent: parent.current,
      state: EditorState.create({
        doc: initialCode,
        extensions: [
          basicSetup,
          // After the line numbers and folding, right next to the code, like in IntelliJ.
          marcasDeCambios(initialCode),
          python(),
          syntaxHighlighting(highlight),
          indentUnit.of("    "),
          // Highest precedence: CodeMirror's own Mod-Enter inserts a blank line.
          Prec.highest(
            keymap.of([
              {
                key: "Mod-Enter",
                run: () => {
                  onRunRef.current?.();
                  return true;
                },
              },
            ]),
          ),
          keymap.of([indentWithTab]),
          theme,
          EditorView.contentAttributes.of(attributes),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) onChangeRef.current(update.state.doc.toString());
          }),
        ],
      }),
    });
    if (enfocar) view.focus();
    return () => view.destroy();
  }, [initialCode, label, describedBy, enfocar]);

  return (
    <div
      className={`overflow-hidden rounded-lg border border-zinc-300 bg-zinc-50 transition-shadow focus-within:border-sky-600 focus-within:ring-3 focus-within:ring-sky-500/20 dark:border-white/10 dark:bg-[#131417] dark:focus-within:border-sky-400 ${SYNTAX_COLOURS}`}
    >
      <PestanaArchivo detalle={<EstadoPython estado={estadoPython} />} />
      <div ref={parent} />
    </div>
  );
}
