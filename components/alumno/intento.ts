"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";
import type { T } from "@/lib/i18n/tipos";

export type AttemptBody = {
  exerciseId: string;
  answer: string;
  output: string;
  passed: boolean;
  timedOut: boolean;
};

export type SaveResult = { ok: true; passed: boolean } | { ok: false; error: string };

/** Saves one «Comprobar» with POST /api/intento. In `predict`, the server decides `passed`. Errors in `t`'s language (#272). */
export async function saveAttempt(body: AttemptBody, t: T): Promise<SaveResult> {
  try {
    const response = await fetch("/api/intento", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await response.json().catch(() => null)) as { passed?: boolean; error?: string } | null;
    if (!response.ok) {
      return { ok: false, error: `${t("alumno.intento.noGuarda")} ${data?.error ?? ""}`.trim() };
    }
    return { ok: true, passed: data?.passed === true };
  } catch {
    return { ok: false, error: t("alumno.intento.sinConexion") };
  }
}

/**
 * After a saved attempt, refresh the page data. Solved: stay on the exercise
 * (without ?ejercicio the page would jump to the next unsolved one) so the
 * list shows the ✓. Failed: the Tutor learns it and opens with a question.
 */
export function useAfterAttempt(exerciseId: string): (passed: boolean) => void {
  const router = useRouter();
  return useCallback(
    (passed: boolean) => {
      if (passed) router.replace(`/alumno?ejercicio=${encodeURIComponent(exerciseId)}`, { scroll: false });
      router.refresh();
    },
    [router, exerciseId],
  );
}
