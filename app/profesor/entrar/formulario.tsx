"use client";

import { useState, type FormEvent } from "react";

/** Only a path of this app: never send the teacher to another site after entering. */
function nextPath(): string {
  const next = new URLSearchParams(window.location.search).get("siguiente") ?? "";
  return next.startsWith("/") && !next.startsWith("//") ? next : "/profesor";
}

export function FormularioEntrar() {
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function entrar(event: FormEvent) {
    event.preventDefault();
    setEnviando(true);
    setError(null);
    try {
      const res = await fetch("/api/profesor/entrar", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ codigo }),
      });
      if (res.ok) {
        window.location.assign(nextPath());
        return;
      }
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      setError(body?.error ?? "No se ha podido entrar.");
    } catch {
      setError("No se ha podido conectar con el servidor.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={entrar} className="flex w-full max-w-xs flex-col gap-3">
      <label htmlFor="codigo" className="text-base font-medium">
        Código de profesor
      </label>
      <input
        id="codigo"
        name="codigo"
        inputMode="numeric"
        autoComplete="off"
        autoFocus
        required
        value={codigo}
        onChange={(e) => setCodigo(e.target.value)}
        className="rounded-md border border-zinc-400 bg-white px-3 py-2 text-xl tracking-widest"
      />
      <button
        type="submit"
        disabled={enviando}
        className="rounded-md bg-sky-800 px-4 py-2 text-lg font-semibold text-white hover:bg-sky-900 disabled:opacity-60"
      >
        {enviando ? "Entrando…" : "Entrar"}
      </button>
      {error && (
        <p role="alert" className="text-base text-red-700">
          {error}
        </p>
      )}
    </form>
  );
}
