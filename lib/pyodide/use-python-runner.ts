"use client";

import { useCallback, useSyncExternalStore } from "react";
import { createPythonRunner, type PythonRunner, type RunnerStatus, type RunResult } from "./index";

// One runner per tab: Pyodide loads once and stays loaded while the student
// moves between exercises.
let shared: PythonRunner | null = null;

function getRunner(): PythonRunner {
  shared ??= createPythonRunner();
  return shared;
}

const subscribe = (onChange: () => void) => getRunner().subscribe(onChange);
const getStatus = (): RunnerStatus => getRunner().getStatus();
const getServerStatus = (): RunnerStatus => "loading";

/** The shared Python runner's status, and a function to run code with it. Starts loading Pyodide on mount. */
export function usePythonRunner(): { status: RunnerStatus; run: (code: string) => Promise<RunResult> } {
  const status = useSyncExternalStore(subscribe, getStatus, getServerStatus);
  const run = useCallback((code: string) => getRunner().run(code), []);
  return { status, run };
}
