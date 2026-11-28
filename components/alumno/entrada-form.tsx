"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition, type FormEvent } from "react";
import { NAME_MAX_LENGTH } from "@/app/api/sesion/limites";

/** Home form: the student's name, then enter as student or as teacher. */
export function EntradaForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  // Next keeps this page mounted (hidden) after leaving it, so "pending" must
  // end when the navigation ends, or the buttons stay disabled on coming back.
  const [navigating, startNavigation] = useTransition();
  const pending = sending || navigating;
  const inputId = useId();
  const errorId = useId();

  async function enterAsStudent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (name.trim() === "") {
      setError("Escribe tu nombre para entrar.");
      return;
    }
    setSending(true);
    setError(null);
    try {
      const response = await fetch("/api/sesion", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(body?.error ?? "No se ha podido entrar. Inténtalo otra vez.");
        return;
      }
      startNavigation(() => router.push("/alumno"));
    } catch {
      setError("No hay conexión con el servidor. Inténtalo otra vez.");
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={enterAsStudent} noValidate className="flex w-full max-w-sm flex-col gap-4 text-left">
      <div className="flex flex-col gap-2">
        <label htmlFor={inputId} className="text-sm font-medium">
          ¿Cómo te llamas?
        </label>
        <input
          id={inputId}
          name="name"
          autoComplete="given-name"
          autoFocus
          maxLength={NAME_MAX_LENGTH}
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            if (error) setError(null);
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-base text-zinc-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30 aria-invalid:border-red-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        />
        <p id={errorId} role="alert" className="min-h-5 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      </div>

      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-indigo-600 px-4 py-2.5 font-medium text-white hover:bg-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-60 dark:focus-visible:outline-indigo-400"
      >
        {pending ? "Entrando…" : "Entrar como alumno"}
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => startNavigation(() => router.push("/profesor"))}
        className="rounded-lg border border-zinc-300 px-4 py-2.5 font-medium hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-60 dark:border-zinc-700 dark:focus-visible:outline-indigo-400 dark:hover:bg-zinc-800"
      >
        Soy el profesor
      </button>
    </form>
  );
}
