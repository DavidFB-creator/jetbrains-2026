"use client";

import { useCallback, useEffect, useState } from "react";
import { noteSession } from "./sesion";

/** How often the teacher's panels ask the server for fresh data. */
export const REFRESH_MS = 3000;

export type Polled<T> = (
  | { kind: "loading"; failed: boolean } // `failed`: the first request did not answer yet
  | { kind: "ready"; data: T; updatedAt: Date; error: boolean } // `error`: showing old data
) & {
  /** Asks again right now (for example after the teacher changes something). */
  refresh: () => void;
};

type State<T> =
  | { kind: "loading"; failed: boolean }
  | { kind: "ready"; data: T; updatedAt: Date; error: boolean };

/**
 * GETs `url` now and again every `intervalMs` after each answer, so slow
 * requests never pile up. If a request fails, the last data stays.
 */
export function usePolling<T>(url: string, intervalMs: number = REFRESH_MS): Polled<T> {
  const [state, setState] = useState<State<T>>({ kind: "loading", failed: false });
  // Bumping it restarts the loop, which asks at once.
  const [round, setRound] = useState(0);
  const refresh = useCallback(() => setRound((n) => n + 1), []);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function load() {
      try {
        const res = await fetch(url, { cache: "no-store" });
        noteSession(res); // a 401 shows «La sesión de profesor ha caducado» (#161)
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as T;
        if (!cancelled) setState({ kind: "ready", data, updatedAt: new Date(), error: false });
      } catch {
        if (cancelled) return;
        setState((prev) => (prev.kind === "ready" ? { ...prev, error: true } : { kind: "loading", failed: true }));
      }
      if (!cancelled) timer = setTimeout(load, intervalMs);
    }

    void load();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [url, intervalMs, round]);

  return { ...state, refresh };
}
