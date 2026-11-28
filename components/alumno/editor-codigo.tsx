"use client";

import { indentWithTab } from "@codemirror/commands";
import { python } from "@codemirror/lang-python";
import { HighlightStyle, indentUnit, syntaxHighlighting } from "@codemirror/language";
import { tags } from "@lezer/highlight";
import { EditorState } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { basicSetup } from "codemirror";
import { useEffect, useRef } from "react";

// Inherit the page colours so the editor works in light and dark mode.
const theme = EditorView.theme({
  "&": { backgroundColor: "transparent", color: "inherit", fontSize: "14px" },
  "&.cm-focused": { outline: "none" },
  ".cm-content": { fontFamily: "var(--font-geist-mono), ui-monospace, monospace", padding: "12px 0" },
  ".cm-gutters": { backgroundColor: "transparent", color: "#71717a", border: "none" },
  ".cm-activeLine, .cm-activeLineGutter": { backgroundColor: "rgba(127, 127, 127, 0.08)" },
  ".cm-cursor": { borderLeftColor: "currentColor" },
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

// Light: Tailwind 700–800 tones. Dark: 400 tones.
const SYNTAX_COLOURS =
  "[--cm-keyword:#7e22ce] [--cm-number:#92400e] [--cm-string:#166534] [--cm-comment:#52525b] [--cm-function:#1d4ed8] " +
  "dark:[--cm-keyword:#c084fc] dark:[--cm-number:#fbbf24] dark:[--cm-string:#4ade80] dark:[--cm-comment:#a1a1aa] dark:[--cm-function:#60a5fa]";

type Props = {
  /** Code shown when the editor mounts. To start over with other code, remount with a new `key`. */
  initialCode: string;
  onChange: (code: string) => void;
  label: string;
  describedBy?: string;
};

/** Python editor (CodeMirror). Tab indents; Esc and then Tab leaves the editor. */
export function EditorCodigo({ initialCode, onChange, label, describedBy }: Props) {
  const parent = useRef<HTMLDivElement>(null);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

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
          python(),
          syntaxHighlighting(highlight),
          indentUnit.of("    "),
          keymap.of([indentWithTab]),
          theme,
          EditorView.contentAttributes.of(attributes),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) onChangeRef.current(update.state.doc.toString());
          }),
        ],
      }),
    });
    return () => view.destroy();
  }, [initialCode, label, describedBy]);

  return (
    <div
      ref={parent}
      className={`overflow-hidden rounded-lg border border-zinc-300 bg-zinc-50 focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/30 dark:border-zinc-700 dark:bg-zinc-900 ${SYNTAX_COLOURS}`}
    />
  );
}
