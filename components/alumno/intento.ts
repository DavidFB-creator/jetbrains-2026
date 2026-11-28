"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";

export type AttemptBody = {
  exerciseId: string;
  answer: string;
  output: string;
  passed: boolean;
  timedOut: boolean;
};

export type SaveResult = { ok: true; passed: boolean } | { ok: false; error: string };

/** Saves one «Comprobar» with POST /api/intento. In `predict`, the server decides `passed`. */
export async function saveAttempt(body: AttemptBody): Promise<SaveResult> {
  try {
    const response = await fetch("/api/intento", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await response.json().catch(() => null)) as { passed?: boolean; error?: string } | null;
    if (!response.ok) {
      return { ok: false, error: `No se ha podido guardar el intento. ${data?.error ?? ""}`.trim() };
    }
    return { ok: true, passed: data?.passed === true };
  } catch {
    return { ok: false, error: "No se ha podido guardar el intento: no hay conexión con el servidor." };
  }
}

/**
 * After a solved exercise: stay on it (without ?ejercicio the page would jump
 * to the next unsolved one) and refresh the list so it shows the ✓.
 */
export function useShowSolved(exerciseId: string): () => void {
  const router = useRouter();
  return useCallback(() => {
    router.replace(`/alumno?ejercicio=${encodeURIComponent(exerciseId)}`, { scroll: false });
    router.refresh();
  }, [router, exerciseId]);
}
