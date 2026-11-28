/**
 * Visible keyboard focus for links and buttons, with at least 3:1 contrast
 * against the page in light and dark mode (WCAG 1.4.11). indigo-600 is only
 * just enough on the dark page, and not enough on dark boxes, so dark mode uses indigo-400.
 */
export const FOCO =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:focus-visible:outline-indigo-400";
