// Messages between the main thread (PythonRunner) and the Pyodide worker.

// Last stable 0.x release. Pyodide 314+ refuses to start in classic workers,
// and Turbopack always bundles `new Worker(...)` as a classic worker.
export const PYODIDE_VERSION = "0.29.5";
export const PYODIDE_INDEX_URL = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;

/**
 * The copy the app serves itself (`npm run pyodide:local` puts it in public/), tried before
 * the CDN so «Arregla el bug» works without internet (#157).
 */
export const PYODIDE_LOCAL_PATH = `/pyodide/v${PYODIDE_VERSION}/full/`;

/** The core of Pyodide, all our exercises need: no extra packages. */
export const PYODIDE_CORE_FILES = [
  "pyodide.js",
  "pyodide.mjs",
  "pyodide.asm.js",
  "pyodide.asm.wasm",
  "python_stdlib.zip",
  "pyodide-lock.json",
] as const;

/** Name Python shows in tracebacks for the student's program. */
export const STUDENT_FILENAME = "<alumno>";

/** Longest output we keep from one run, so a huge print loop cannot flood the UI. */
export const MAX_OUTPUT_CHARS = 20_000;

export type PythonErrorInfo = {
  /** Python exception class, e.g. "NameError". */
  type: string;
  /** Line of the student's program where it failed, if Python says so. */
  line: number | null;
  /** Python's message, e.g. "name 'x' is not defined". */
  message: string;
};

export type WorkerRequest = { kind: "run"; id: number; code: string };

export type WorkerResponse =
  | { kind: "ready" }
  | { kind: "load-error"; message: string }
  | { kind: "result"; id: number; output: string; error: PythonErrorInfo | null };
