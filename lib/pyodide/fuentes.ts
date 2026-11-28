// Where the worker loads Pyodide from (#157): first the copy the app serves itself, then the
// CDN. Pure: the actual loading is passed in, so this can be tested without a browser.
import { PYODIDE_INDEX_URL, PYODIDE_LOCAL_PATH } from "./protocol";

export type PyodideSource = { name: "local" | "cdn"; indexURL: string; timeoutMs: number };

/** The local copy answers fast or not at all; the CDN may need a while on a slow wifi (12 MB). */
export const LOCAL_TIMEOUT_MS = 20_000;
export const CDN_TIMEOUT_MS = 90_000;

/** In order of preference, for a worker served from `origin`. */
export function pyodideSources(origin: string): PyodideSource[] {
  return [
    { name: "local", indexURL: new URL(PYODIDE_LOCAL_PATH, origin).href, timeoutMs: LOCAL_TIMEOUT_MS },
    { name: "cdn", indexURL: PYODIDE_INDEX_URL, timeoutMs: CDN_TIMEOUT_MS },
  ];
}

const label = (source: PyodideSource) => (source.name === "local" ? "desde esta app" : "desde internet (jsDelivr)");

/**
 * Short reason for the student: the browser's own message («Failed to execute 'importScripts'
 * on 'WorkerGlobalScope': The script at … failed to load.») says nothing to them.
 */
function shortReason(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (/importScripts|failed to load|NetworkError|Failed to fetch|404/i.test(message)) return "no se encuentra";
  if (/^no ha terminado en/.test(message)) return message;
  return message.length > 120 ? `${message.slice(0, 120)}…` : message;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`no ha terminado en ${Math.round(ms / 1000)} s`)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/**
 * Tries each source in order, each one with its time limit, and returns the first that loads.
 * If none does, the error says what happened with each, in Spanish (the runner shows it as
 * «No se ha podido cargar Python: …»).
 */
export async function loadFirstAvailable<T>(
  sources: readonly PyodideSource[],
  loadFrom: (source: PyodideSource) => Promise<T>,
): Promise<{ value: T; source: PyodideSource }> {
  const failures: string[] = [];
  for (const source of sources) {
    try {
      // `Promise.resolve().then` so a loader that throws synchronously (importScripts) also counts as a failure.
      const value = await withTimeout(Promise.resolve().then(() => loadFrom(source)), source.timeoutMs);
      return { value, source };
    } catch (error) {
      // The full error, for whoever opens the browser's console.
      console.warn(`Pyodide ${label(source)}:`, error);
      failures.push(`${label(source)} (${shortReason(error)})`);
    }
  }
  throw new Error(`no ha cargado ni ${failures.join(" ni ")}. Comprueba la conexión o avisa al profesor.`);
}
