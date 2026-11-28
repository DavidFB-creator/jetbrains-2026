"use client";

import { useRef, useState } from "react";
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
  // Attempts are saved in the background, one after another, in click order.
  const saving = useRef<Promise<void>>(Promise.resolve());

  async function check(program: string) {
    setChecking(true);
    // Clear the last result: the same verdict twice in a row is announced again.
    setVerdict(null);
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
    // The result is already on screen: the student can try again while the
    // attempt is saved (a failed one also waits for the server's diagnosis).
    setChecking(false);
    const passed = outcome.kind === "passed";
    const attempt = {
      exerciseId: exercise.id,
      answer: program,
      output: attemptOutput(result),
      passed,
      timedOut: result.timedOut,
    };
    saving.current = saving.current.then(async () => {
      const saved = await saveAttempt(attempt);
      if (!saved.ok) setNotice(saved.error);
      else afterAttempt(passed);
    });
    await saving.current;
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
