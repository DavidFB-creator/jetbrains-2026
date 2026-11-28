/**
 * How the scripts a person runs (demo:preparar, demo:parar, seed:clase, eval:diagnosticador,
 * eval:comparar and docs:proceso) end on an error:
 * - expected (`UserError`: a bad option, no key, a busy port…): only the message, which says what to do;
 * - unexpected (a bug): the message and the stack trace, which is needed to fix it.
 */

/** Something the person can fix: a bad option, a missing key, a busy port, a server that doesn't answer… */
export class UserError extends Error {
  name = "UserError";
}

/** What to print when a script ends with `error`. */
export function errorReport(error: unknown): string {
  if (error instanceof UserError) return `✘ ${error.message}`;
  if (!(error instanceof Error)) return `✘ Error inesperado: ${String(error)}`;
  const frames = (error.stack ?? "").split("\n").filter((line) => /^\s+at /.test(line));
  return [`✘ Error inesperado: ${error.message}`, "  Es un fallo del script. Esta traza sirve para arreglarlo:", ...frames].join("\n");
}

/** Runs a script's `main`: if it throws, prints `errorReport` and exits with 1. */
export function runScript(main: () => unknown): void {
  Promise.resolve()
    .then(main)
    .catch((error: unknown) => {
      console.error(errorReport(error));
      process.exit(1);
    });
}
