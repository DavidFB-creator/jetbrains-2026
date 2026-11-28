"use client";

import { useState } from "react";
import type { RunResult } from "@/lib/pyodide";
import { usePythonRunner } from "@/lib/pyodide/use-python-runner";
import { saveAttempt, useAfterAttempt } from "./intento";
import { attemptOutput, judge, type Verdict } from "./resultado";

/**
 * «Comprobar» for exercises the student solves by running a program (fix and
 * parsons): run it with Pyodide, compare with the expected output and save
 * the attempt.
 */
export function useComprobar(exercise: { id: string; expectedOutput: string }) {
  const { status, run } = usePythonRunner();
  const afterAttempt = useAfterAttempt(exercise.id);
  const [checking, setChecking] = useState(false);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function check(program: string) {
    setChecking(true);
    setNotice(null);
    let result: RunResult;
    try {
      result = await run(program);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "No se ha podido ejecutar el programa.");
      setChecking(false);
      return;
    }
    const outcome = judge(result, exercise.expectedOutput);
    setVerdict(outcome);
    const passed = outcome.kind === "passed";
    const saved = await saveAttempt({
      exerciseId: exercise.id,
      answer: program,
      output: attemptOutput(result),
      passed,
      timedOut: result.timedOut,
    });
    if (!saved.ok) setNotice(saved.error);
    else afterAttempt(passed);
    setChecking(false);
  }

  return {
    check,
    checking,
    /** Pyodide is (re)loading and nothing is running. */
    loading: status === "loading" && !checking,
    verdict,
    notice,
  };
}
