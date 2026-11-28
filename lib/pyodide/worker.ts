// Web Worker that runs the student's Python with Pyodide, off the UI thread.
// PythonRunner terminates it when a program runs too long (e.g. an infinite loop).

import { parsePythonError } from "./errors";
import { loadFirstAvailable, pyodideSources, type PyodideSource } from "./fuentes";
import {
  MAX_OUTPUT_CHARS,
  STUDENT_FILENAME,
  type PythonErrorInfo,
  type WorkerRequest,
  type WorkerResponse,
} from "./protocol";

// The part of the Pyodide API we use. Pyodide is loaded at runtime (the app's own copy or
// its CDN), not bundled from npm.
type Writer = { write(buffer: Uint8Array): number };
type PyDict = { destroy(): void };
type Pyodide = {
  setStdout(options: Writer): void;
  setStderr(options: Writer): void;
  setStdin(options: { error: boolean }): void;
  toPy(value: Record<string, unknown>): PyDict;
  runPythonAsync(code: string, options: { globals: PyDict; filename: string }): Promise<unknown>;
};
type LoadPyodide = (options: { indexURL: string }) => Promise<Pyodide>;

const ctx = self as unknown as {
  postMessage(message: WorkerResponse): void;
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
  importScripts?: (...urls: string[]) => void;
  loadPyodide?: LoadPyodide;
  location: { origin: string };
};

let output = "";
const decoder = new TextDecoder();

function capture(buffer: Uint8Array): number {
  if (output.length < MAX_OUTPUT_CHARS) {
    output += decoder.decode(buffer, { stream: true });
    if (output.length >= MAX_OUTPUT_CHARS) output = `${output.slice(0, MAX_OUTPUT_CHARS)}\n…`;
  }
  return buffer.length;
}

/** Classic worker (what Turbopack builds): importScripts. Module worker: dynamic import. */
async function importLoadPyodide(indexURL: string): Promise<LoadPyodide> {
  // A previous source may have left its loadPyodide: never mix one source's script with another's files.
  delete ctx.loadPyodide;
  let scriptError: unknown = null;
  try {
    ctx.importScripts?.(`${indexURL}pyodide.js`);
    if (ctx.loadPyodide) return ctx.loadPyodide;
  } catch (error) {
    // A missing file (404, no network) or a module worker, which throws on importScripts.
    scriptError = error;
  }
  try {
    const url = `${indexURL}pyodide.mjs`;
    const pyodideModule = (await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url)) as {
      loadPyodide: LoadPyodide;
    };
    return pyodideModule.loadPyodide;
  } catch (error) {
    // In a classic worker the useful error is importScripts' one (for example, the 404).
    throw scriptError ?? error;
  }
}

async function loadFrom(source: PyodideSource): Promise<Pyodide> {
  const loadPyodide = await importLoadPyodide(source.indexURL);
  return loadPyodide({ indexURL: source.indexURL });
}

async function load(): Promise<Pyodide> {
  const { value: pyodide } = await loadFirstAvailable(pyodideSources(ctx.location.origin), loadFrom);
  pyodide.setStdout({ write: capture });
  pyodide.setStderr({ write: (buffer) => buffer.length });
  pyodide.setStdin({ error: true });
  return pyodide;
}

function toErrorInfo(error: unknown): PythonErrorInfo {
  if (error instanceof Error) {
    const type = "type" in error && typeof error.type === "string" ? error.type : error.name;
    return parsePythonError(error.message, type);
  }
  return { type: "Error", line: null, message: String(error) };
}

async function run(pyodide: Pyodide, code: string): Promise<{ output: string; error: PythonErrorInfo | null }> {
  output = "";
  // Each run gets fresh globals, so variables from a previous attempt never leak in.
  const globals = pyodide.toPy({ __name__: "__main__" });
  try {
    await pyodide.runPythonAsync(code, { globals, filename: STUDENT_FILENAME });
    return { output: output + decoder.decode(), error: null };
  } catch (error) {
    return { output: output + decoder.decode(), error: toErrorInfo(error) };
  } finally {
    globals.destroy();
  }
}

const ready = load();
ready.then(
  () => ctx.postMessage({ kind: "ready" }),
  (error: unknown) =>
    ctx.postMessage({
      kind: "load-error",
      message: error instanceof Error ? error.message : String(error),
    }),
);

// Runs are handled one after another.
let queue: Promise<void> = Promise.resolve();
ctx.onmessage = (event) => {
  const request = event.data;
  if (request.kind !== "run") return;
  queue = queue
    .then(async () => {
      const pyodide = await ready;
      const result = await run(pyodide, request.code);
      ctx.postMessage({ kind: "result", id: request.id, ...result });
    })
    // A failed load was already reported with "load-error".
    .catch(() => undefined);
};
