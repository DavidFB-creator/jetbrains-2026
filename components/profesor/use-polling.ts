"use client";

import { useEffect, useState } from "react";

/** How often the teacher's panels ask the server for fresh data. */
export const REFRESH_MS = 3000;

export type Polled<T> =
  | { kind: "loading"; failed: boolean } // `failed`: the first request did not answer yet
  | { kind: "ready"; data: T; updatedAt: Date; error: boolean }; // `error`: showing old data

/**
 * GETs `url` now and again every `intervalMs` after each answer, so slow
 * requests never pile up. If a request fails, the last data stays.
 */
export function usePolling<T>(url: string, intervalMs: number = REFRESH_MS): Polled<T> {
  const [state, setState] = useState<Polled<T>>({ kind: "loading", failed: false });

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function refresh() {
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as T;
        if (!cancelled) setState({ kind: "ready", data, updatedAt: new Date(), error: false });
      } catch {
        if (cancelled) return;
        setState((prev) => (prev.kind === "ready" ? { ...prev, error: true } : { kind: "loading", failed: true }));
      }
      if (!cancelled) timer = setTimeout(refresh, intervalMs);
    }

    void refresh();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [url, intervalMs]);

  return state;
}
