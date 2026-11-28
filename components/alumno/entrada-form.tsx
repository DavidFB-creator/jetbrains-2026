"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition, type FormEvent } from "react";
import { NAME_MAX_LENGTH } from "@/app/api/sesion/limites";
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, CAMPO } from "@/components/ui/estilos";
import { IconoFlecha } from "@/components/ui/iconos";
import { Kodee } from "@/components/ui/kodee";

const SIN_CONEXION = "No hay conexión con el servidor. Inténtalo otra vez.";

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
      setError(SIN_CONEXION);
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={enterAsStudent} noValidate className="flex w-full flex-col gap-3 text-left">
      <div className="flex flex-col gap-2">
        <label htmlFor={inputId} className="text-sm font-semibold">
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
          placeholder="Por ejemplo, Laura"
          className={`${CAMPO} py-3 text-base aria-invalid:border-red-600 dark:aria-invalid:border-red-400`}
        />
        {error === SIN_CONEXION && <Kodee pose="patinando" size="sm" className="self-center" />}
        <p id={errorId} role="alert" className="min-h-5 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      </div>

      <button
        type="submit"
        disabled={pending}
        className={`${BOTON_PRIMARIO} px-4 py-3`}
      >
        {pending ? "Entrando…" : "Entrar como alumno"}
        {!pending && <IconoFlecha className="size-4" />}
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => startNavigation(() => router.push("/profesor"))}
        className={`${BOTON_SECUNDARIO} px-4 py-3`}
      >
        Soy el profesor
      </button>
    </form>
  );
}
