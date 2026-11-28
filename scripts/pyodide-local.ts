/**
 * Puts the app's own copy of Pyodide in public/ (#157):
 *
 *   npm run pyodide:local
 *
 * The worker tries it first and only goes to the CDN if it isn't there. demo:preparar does
 * the same on its own, so this is for `npm run dev`/`start` by hand.
 */
import { pyodideLine } from "./demo-report";
import { runScript, UserError } from "./errores";
import { ensureLocalPyodide } from "./pyodide";

runScript(() => {
  const status = ensureLocalPyodide();
  if (!status.ok) throw new UserError(pyodideLine(status));
  console.log(pyodideLine(status));
});
