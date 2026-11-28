import type { PythonErrorInfo, WorkerRequest, WorkerResponse } from "./protocol";

/** What PythonRunner needs from a worker. A real Web Worker fits; tests use a fake. */
export type WorkerLike = {
  postMessage(message: WorkerRequest): void;
  terminate(): void;
  onmessage: ((event: MessageEvent<WorkerResponse>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
};

export type RunResult = {
  output: string;
  error: PythonErrorInfo | null;
  /** The program ran past the time limit and was stopped. */
  timedOut: boolean;
};

/** "loading" also covers the reload after a timeout. "failed": Pyodide could not load. */
export type RunnerStatus = "loading" | "ready" | "running" | "failed";

export const DEFAULT_TIMEOUT_MS = 3000;

type Pending = { id: number; resolve: (result: RunResult) => void; timer: ReturnType<typeof setTimeout> };

/**
 * Runs Python programs in a worker, one at a time, with a time limit. When a
 * program runs too long the worker is terminated and a fresh one is started,
 * so an infinite loop never freezes the tab.
 */
export class PythonRunner {
  private worker!: WorkerLike;
  private ready!: Promise<void>;
  private status: RunnerStatus = "loading";
  private readonly listeners = new Set<(status: RunnerStatus) => void>();
  private pending: Pending | null = null;
  private nextId = 1;
  private queue: Promise<unknown> = Promise.resolve();
  private disposed = false;

  constructor(
    private readonly createWorker: () => WorkerLike,
    private readonly timeoutMs = DEFAULT_TIMEOUT_MS,
  ) {
    this.spawn();
  }

  getStatus(): RunnerStatus {
    return this.status;
  }

  /** Calls `listener` on every status change. Returns a function that unsubscribes. */
  subscribe(listener: (status: RunnerStatus) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * Runs `code` and resolves with its output. The time limit starts once
   * Pyodide is loaded, so a slow first download never counts as a timeout.
   * Rejects only if Pyodide cannot be loaded.
   */
  run(code: string): Promise<RunResult> {
    const job = this.queue.then(() => this.runNow(code));
    this.queue = job.catch(() => undefined);
    return job;
  }

  dispose(): void {
    this.disposed = true;
    if (this.pending) clearTimeout(this.pending.timer);
    this.pending = null;
    this.worker.terminate();
    this.listeners.clear();
  }

  private async runNow(code: string): Promise<RunResult> {
    if (this.disposed) throw new Error("El ejecutor de Python ya está cerrado.");
    if (this.status === "failed") this.spawn(); // try loading again
    await this.ready;

    return new Promise<RunResult>((resolve) => {
      const id = this.nextId++;
      const timer = setTimeout(() => this.timeOut(id), this.timeoutMs);
      this.pending = { id, resolve, timer };
      this.setStatus("running");
      this.worker.postMessage({ kind: "run", id, code });
    });
  }

  private timeOut(id: number): void {
    const pending = this.pending;
    if (!pending || pending.id !== id) return;
    this.pending = null;
    this.worker.terminate();
    this.spawn();
    pending.resolve({ output: "", error: null, timedOut: true });
  }

  private spawn(): void {
    const worker = this.createWorker();
    this.worker = worker;
    this.setStatus("loading");
    this.ready = new Promise<void>((resolve, reject) => {
      const fail = (message: string) => {
        if (this.worker !== worker) return;
        this.setStatus("failed");
        reject(new Error(message));
      };
      worker.onmessage = (event) => {
        if (this.worker !== worker) return; // message from a terminated worker
        const message = event.data;
        if (message.kind === "ready") {
          this.setStatus("ready");
          resolve();
        } else if (message.kind === "load-error") {
          fail(`No se ha podido cargar Python: ${message.message}`);
        } else {
          this.settle(message.id, { output: message.output, error: message.error, timedOut: false });
        }
      };
      worker.onerror = (event) => fail(`No se ha podido cargar Python: ${event.message}`);
    });
    // Callers see the rejection through run(); avoid an unhandled one here.
    this.ready.catch(() => undefined);
  }

  private settle(id: number, result: RunResult): void {
    const pending = this.pending;
    if (!pending || pending.id !== id) return;
    clearTimeout(pending.timer);
    this.pending = null;
    this.setStatus("ready");
    pending.resolve(result);
  }

  private setStatus(status: RunnerStatus): void {
    if (this.status === status) return;
    this.status = status;
    for (const listener of this.listeners) listener(status);
  }
}
