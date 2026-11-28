// Client-side Python for the student's exercises. Use only from client components.

import { PythonRunner, type WorkerLike } from "./runner";

export { formatPythonError, parsePythonError } from "./errors";
export type { PythonErrorInfo } from "./protocol";
export { DEFAULT_TIMEOUT_MS, PythonRunner, type RunResult, type RunnerStatus } from "./runner";

/** Starts a runner backed by the Pyodide Web Worker. Starts downloading Pyodide right away. */
export function createPythonRunner(timeoutMs?: number): PythonRunner {
  // Turbopack builds this as a classic worker whatever `type` says; worker.ts handles both kinds.
  const createWorker = (): WorkerLike =>
    new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }) as WorkerLike;
  return new PythonRunner(createWorker, timeoutMs);
}
