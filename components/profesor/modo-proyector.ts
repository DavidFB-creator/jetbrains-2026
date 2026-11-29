"use client";

// Projector mode (#79): browser part. The mode and the alias table live outside
// React (localStorage + a tiny store) so every panel of /profesor shares them.
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { useT } from "@/lib/i18n/cliente";
import { aliasLabel, assignAliases, parseAliasTable, type AliasTable } from "./alias";

const MODE_KEY = "radar:modo-proyector";
const ALIAS_KEY = "radar:alias-alumnos";
const URL_PARAM = "proyector";
const EMPTY: AliasTable = {};

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener); // other tabs
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null; // private mode or blocked storage: works, just without memory
  }
}

function writeStorage(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Same as above: the mode still works for this page.
  }
}

// ---- Mode ----

function readMode(): boolean {
  if (new URLSearchParams(window.location.search).get(URL_PARAM) === "1") return true;
  return readStorage(MODE_KEY) === "1";
}

export function setProjectorMode(on: boolean) {
  writeStorage(MODE_KEY, on ? "1" : "0");
  if (!on) {
    // ?proyector=1 would turn it on again: drop it from the address bar.
    const url = new URL(window.location.href);
    if (url.searchParams.has(URL_PARAM)) {
      url.searchParams.delete(URL_PARAM);
      window.history.replaceState(window.history.state, "", url);
    }
  }
  emit();
}

/** Whether names are hidden. On the server (and during hydration) it is false. */
export function useProjectorMode(): boolean {
  return useSyncExternalStore(subscribe, readMode, () => false);
}

// ---- Aliases ----

let aliases: AliasTable | null = null;

function getAliases(): AliasTable {
  aliases ??= parseAliasTable(readStorage(ALIAS_KEY));
  return aliases;
}

function registerStudents(ids: readonly string[]) {
  const current = getAliases();
  const next = assignAliases(current, ids);
  if (next === current) return;
  aliases = next;
  writeStorage(ALIAS_KEY, JSON.stringify(next));
  emit();
}

/**
 * Returns how to show a student: their name, or their stable alias in projector
 * mode. Registers `ids` so each one gets an alias as soon as it appears.
 */
export function useStudentName(ids: readonly string[]) {
  const t = useT();
  const on = useProjectorMode();
  const table = useSyncExternalStore(subscribe, getAliases, () => EMPTY);
  const key = ids.join("\n");

  useEffect(() => {
    if (on && key) registerStudents(key.split("\n"));
  }, [on, key]);

  return useCallback(
    (student: { id: string; name: string }) => {
      if (!on) return student.name;
      const n = table[student.id];
      // Before a new student gets their number: «Alumno», never a real name.
      return n ? aliasLabel(n, t("profesor.comun.alias")) : t("profesor.mapa.alumno");
    },
    [on, table, t],
  );
}
