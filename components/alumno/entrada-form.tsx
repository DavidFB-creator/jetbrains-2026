"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition, type FormEvent } from "react";
import { NAME_MAX_LENGTH } from "@/app/api/sesion/limites";
import { BOTON_PRIMARIO, CAMPO } from "@/components/ui/estilos";
import { IconoFlecha } from "@/components/ui/iconos";
import { Kodee } from "@/components/ui/kodee";
import { useT } from "@/lib/i18n/cliente";

/** Home form: the student's name, then enter as a student (the teacher has a choice of its own, #220). */
export function EntradaForm() {
  const t = useT();
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  // Without a connection Kodee keeps the message company (the text is in each language).
  const [sinConexion, setSinConexion] = useState(false);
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
      setError(t("portada.entrar.vacio"));
      return;
    }
    setSending(true);
    setError(null);
    setSinConexion(false);
    try {
      const response = await fetch("/api/sesion", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(body?.error ?? t("portada.entrar.fallo"));
        return;
      }
      startNavigation(() => router.push("/alumno"));
    } catch {
      setError(t("portada.entrar.sinConexion"));
      setSinConexion(true);
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={enterAsStudent} noValidate className="flex w-full flex-col gap-3 text-left">
      <div className="flex flex-col gap-2">
        <label htmlFor={inputId} className="text-sm font-semibold">
          {t("portada.entrar.etiqueta")}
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
            setSinConexion(false);
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          placeholder={t("portada.entrar.ejemplo")}
          className={`${CAMPO} py-3 text-base aria-invalid:border-red-600`}
        />
        {sinConexion && <Kodee pose="patinando" size="sm" className="self-center" />}
        {/* Takes no room until there is an error: the button sits right under the field. */}
        <p id={errorId} role="alert" className="text-sm text-red-600 empty:hidden">
          {error}
        </p>
      </div>

      <button
        type="submit"
        disabled={pending}
        className={`${BOTON_PRIMARIO} px-4 py-3`}
      >
        {pending ? t("portada.entrar.entrando") : t("portada.entrar.boton")}
        {!pending && <IconoFlecha className="size-4" />}
      </button>
    </form>
  );
}
