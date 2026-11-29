// Shared look of the whole app (home, student and teacher screens). The idea comes from JetBrains IDEs
// (the «Islands» theme) and JetBrains Air: panels floating on a background
// canvas, a white title bar with a thin blue line, one blue accent (sky-700) and a dot grid that
// echoes Air's dotted icon. Every text colour here has at least 4.5:1 contrast
// on its background (WCAG AA).

/**
 * Visible keyboard focus for links and buttons, with at least 3:1 contrast
 * against what is around them (WCAG 1.4.11).
 */
export const FOCO =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700";

/** Visible focus on the dark title bar: white. Only the teacher's panel, until #258 (#264). */
export const FOCO_SOBRE_BARRA = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

/**
 * The page canvas: a cool grey with a faint dot grid and a soft blue haze at
 * the top. The solid colour is what contrast checks see.
 */
export const FONDO =
  "selection:bg-sky-200 selection:text-sky-950 [color-scheme:light] bg-[#eceef2] [background-image:radial-gradient(circle_at_1px_1px,rgb(15_23_42/0.08)_1px,transparent_0),radial-gradient(ellipse_70%_45%_at_50%_0%,rgb(3_105_161/0.09),transparent)] [background-size:20px_20px,100%_100%] text-zinc-900";

/** The dark title bar. Only the teacher's panel still uses it, until #258 lands (then it goes, #264). */
export const BARRA = "border-b border-white/10 bg-[#111216] text-white";

/** The title bar (#264): white, like the islands, with the brand line under it. */
export const BARRA_CLARA = "border-b border-zinc-200 bg-white text-zinc-900";

/** A panel («island») on the canvas. */
export const ISLA =
  "rounded-xl border border-zinc-300/70 bg-white";

/** Header of a panel, like a tool window title. */
export const CABECERA_ISLA =
  "flex items-center justify-between gap-3 border-b border-zinc-200 px-4 py-2.5";

/** Title inside a panel header. */
export const TITULO_ISLA = "text-[13px] font-semibold text-zinc-700";

/**
 * Icon tile next to a section title on the teacher screen. Violet, the colour
 * of what the AI proposes there (groups, explanations, warm-ups).
 */
export const TESELA_SECCION =
  "grid size-12 shrink-0 place-items-center rounded-xl bg-violet-100 text-violet-800 ring-1 ring-violet-200";

/** Inset area inside a panel (code, outputs). */
export const HUECO = "rounded-lg border border-zinc-200 bg-zinc-50";

/** Text fields. */
export const CAMPO =
  "rounded-lg border border-zinc-300 bg-white px-3 py-2 text-zinc-900 outline-none transition-shadow placeholder:text-zinc-500 focus:border-sky-600 focus:ring-3 focus:ring-sky-500/20";

// Pressed: it sinks 1px, so a click feels like a click. Not when it is unavailable,
// and nothing moves with prefers-reduced-motion.
const BOTON =
  "inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-[color,background-color,border-color,translate] duration-150 active:translate-y-px aria-disabled:active:translate-y-0 disabled:active:translate-y-0 motion-reduce:transition-colors motion-reduce:active:translate-y-0";

/**
 * Main action, in the one blue accent. Not available:
 * `aria-disabled` (not `disabled`), so it keeps the keyboard focus.
 */
export const BOTON_PRIMARIO = `${BOTON} bg-sky-700 text-white hover:bg-sky-800 aria-disabled:cursor-not-allowed aria-disabled:opacity-55 aria-disabled:hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-55 ${FOCO}`;

/** Something that cannot be undone easily (revoke, discard). */
export const BOTON_PELIGRO = `${BOTON} bg-red-700 text-white hover:bg-red-800 aria-disabled:cursor-not-allowed aria-disabled:opacity-55 aria-disabled:hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-55 ${FOCO}`;

/** Second-level action. */
export const BOTON_SECUNDARIO = `${BOTON} border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-55 ${FOCO}`;

/**
 * Small rectangular tag (exercise type, a state). Without a text size: `text-xs` on the student's
 * screen, `text-sm` on the teacher's, which is read from afar (#258). Colours: `TONO`.
 */
export const ETIQUETA = "inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-semibold";

/** The colours of a tag, the same on every screen (#258). */
export const TONO = {
  exito: "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200 dark:bg-emerald-400/10 dark:text-emerald-300 dark:ring-emerald-400/30",
  aviso: "bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-200",
  peligro: "bg-red-50 text-red-800 ring-1 ring-red-200 dark:bg-red-400/10 dark:text-red-300 dark:ring-red-400/30",
  acento: "bg-sky-100 text-sky-900 dark:bg-sky-400/15 dark:text-sky-200",
  neutro: "bg-zinc-100 text-zinc-800 dark:bg-white/10 dark:text-zinc-200",
} as const;

/**
 * Something that appears (a verdict, a message): a short fade-in, with CSS
 * only (@starting-style). Nothing moves with prefers-reduced-motion.
 */
export const APARECE = "transition-opacity duration-200 ease-out starting:opacity-0 motion-reduce:transition-none";

/**
 * Code text on the student screen: JetBrains Mono (--font-codigo, from
 * fuentes.ts) without ligatures, so a beginner sees `!=` and `<=` as they
 * type them, not as `≠` and `≤`.
 */
export const CODIGO = "font-(family-name:--font-codigo) [font-variant-ligatures:none]";
