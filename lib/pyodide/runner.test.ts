import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkerRequest, WorkerResponse } from "./protocol";
import { PythonRunner, type RunnerStatus, type WorkerLike } from "./runner";

class FakeWorker implements WorkerLike {
  onmessage: WorkerLike["onmessage"] = null;
  onerror: WorkerLike["onerror"] = null;
  sent: WorkerRequest[] = [];
  terminated = false;

  postMessage(message: WorkerRequest): void {
    this.sent.push(message);
  }
  terminate(): void {
    this.terminated = true;
  }
  reply(message: WorkerResponse): void {
    this.onmessage?.({ data: message } as MessageEvent<WorkerResponse>);
  }
}

function setup(timeoutMs = 3000) {
  const workers: FakeWorker[] = [];
  const runner = new PythonRunner(() => {
    const worker = new FakeWorker();
    workers.push(worker);
    return worker;
  }, timeoutMs);
  const statuses: RunnerStatus[] = [];
  runner.subscribe((status) => statuses.push(status));
  return { runner, workers, statuses };
}

const flush = () => vi.advanceTimersByTimeAsync(0);

describe("PythonRunner", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("waits for Pyodide to load before running", async () => {
    const { runner, workers } = setup();
    const result = runner.run("print(1)");
    await flush();
    expect(workers[0].sent).toEqual([]);

    workers[0].reply({ kind: "ready" });
    await flush();
    expect(workers[0].sent).toEqual([{ kind: "run", id: 1, code: "print(1)" }]);

    workers[0].reply({ kind: "result", id: 1, output: "1\n", error: null });
    await expect(result).resolves.toEqual({ output: "1\n", error: null, timedOut: false });
    expect(runner.getStatus()).toBe("ready");
  });

  it("does not count the loading time against the limit", async () => {
    const { runner, workers } = setup(3000);
    const result = runner.run("print(1)");
    await vi.advanceTimersByTimeAsync(10_000);
    workers[0].reply({ kind: "ready" });
    await flush();
    workers[0].reply({ kind: "result", id: 1, output: "1\n", error: null });
    await expect(result).resolves.toMatchObject({ timedOut: false });
  });

  it("stops a program that runs too long and starts a fresh worker", async () => {
    const { runner, workers, statuses } = setup(3000);
    workers[0].reply({ kind: "ready" });
    const result = runner.run("while True: pass");
    await vi.advanceTimersByTimeAsync(3000);

    await expect(result).resolves.toEqual({ output: "", error: null, timedOut: true });
    expect(workers[0].terminated).toBe(true);
    expect(workers).toHaveLength(2);
    expect(statuses).toEqual(["ready", "running", "loading"]);

    // The new worker works as soon as it is ready.
    const next = runner.run("print(2)");
    workers[1].reply({ kind: "ready" });
    await flush();
    workers[1].reply({ kind: "result", id: 2, output: "2\n", error: null });
    await expect(next).resolves.toMatchObject({ output: "2\n", timedOut: false });
  });

  it("ignores a late result from a terminated worker", async () => {
    const { runner, workers } = setup(3000);
    workers[0].reply({ kind: "ready" });
    const result = runner.run("while True: pass");
    await vi.advanceTimersByTimeAsync(3000);
    await expect(result).resolves.toMatchObject({ timedOut: true });

    workers[0].reply({ kind: "result", id: 1, output: "late", error: null });
    expect(runner.getStatus()).toBe("loading");
  });

  it("runs programs one at a time", async () => {
    const { runner, workers } = setup();
    workers[0].reply({ kind: "ready" });
    const first = runner.run("print('a')");
    const second = runner.run("print('b')");
    await flush();
    expect(workers[0].sent.map((m) => m.code)).toEqual(["print('a')"]);

    workers[0].reply({ kind: "result", id: 1, output: "a\n", error: null });
    await expect(first).resolves.toMatchObject({ output: "a\n" });
    await flush();
    expect(workers[0].sent.map((m) => m.code)).toEqual(["print('a')", "print('b')"]);

    workers[0].reply({ kind: "result", id: 2, output: "b\n", error: null });
    await expect(second).resolves.toMatchObject({ output: "b\n" });
  });

  it("passes Python errors through", async () => {
    const { runner, workers } = setup();
    workers[0].reply({ kind: "ready" });
    const result = runner.run("print(x)");
    await flush();
    const error = { type: "NameError", line: 1, message: "name 'x' is not defined" };
    workers[0].reply({ kind: "result", id: 1, output: "", error });
    await expect(result).resolves.toEqual({ output: "", error, timedOut: false });
  });

  it("rejects when Pyodide cannot load and retries on the next run", async () => {
    const { runner, workers } = setup();
    const result = runner.run("print(1)");
    await flush();
    workers[0].reply({ kind: "load-error", message: "sin conexión" });
    await expect(result).rejects.toThrow("No se ha podido cargar Python: sin conexión");
    expect(runner.getStatus()).toBe("failed");

    const retry = runner.run("print(1)");
    await flush();
    expect(workers).toHaveLength(2);
    workers[1].reply({ kind: "ready" });
    await flush();
    workers[1].reply({ kind: "result", id: 1, output: "1\n", error: null });
    await expect(retry).resolves.toMatchObject({ output: "1\n" });
  });
});
