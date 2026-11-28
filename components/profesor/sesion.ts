"use client";

import { useSyncExternalStore } from "react";

// Whether the teacher's session has expired (#161). Any request of the panel that gets a
// 401 marks it; any that gets through clears it (the teacher came back in from another tab).
// One flag for the whole page, so every block agrees and the notice is shown once.

let expired = false;
const listeners = new Set<() => void>();

function set(value: boolean) {
  if (expired === value) return;
  expired = value;
  for (const listener of listeners) listener();
}

/** Call with every response of a request to /api/clase/**. */
export function noteSession(res: Response) {
  if (res.status === 401) set(true);
  else if (res.ok) set(false);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The flag right now (for tests and non-React code). */
export function sessionExpired(): boolean {
  return expired;
}

/** True once a request of the panel got a 401. On the server, never. */
export function useSessionExpired(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => expired,
    () => false,
  );
}

/** /profesor/entrar, coming back to this same page after entering. */
export function loginUrl(): string {
  const here = `${window.location.pathname}${window.location.search}`;
  return `/profesor/entrar?siguiente=${encodeURIComponent(here)}`;
}
