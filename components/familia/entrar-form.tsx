"use client";

import { useSearchParams } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { BOTON_PRIMARIO, CAMPO } from "@/components/ui/estilos";

/** A made-up origin to resolve against: only «is it still this origin?» matters. */
const HERE = "http://radar.invalid";

/** Only a family page of this app after entering, resolved the way the browser will. */
export function siguienteFamilia(next: string | null): string {
  if (!next?.startsWith("/")) return "/familia";
  let url: URL;
  try {
    url = new URL(next, HERE);
  } catch {
    return "/familia";
  }
  if (url.origin !== HERE) return "/familia";
  if (url.pathname !== "/familia" && !url.pathname.startsWith("/familia/")) return "/familia";
  if (url.pathname === "/familia/entrar") return "/familia";
  return `${url.pathname}${url.search}${url.hash}`;
}

const ERROR_ID = "codigo-familia-error";
const AYUDA_ID = "codigo-familia-ayuda";

/**
 * The family's code (#200). It comes filled in from the QR (?codigo=), so a family only has to
 * tap «Entrar». A wrong code or too many attempts give a message in Spanish (role="alert"), and
 * the focus goes back to the field.
 */
export function FormularioFamilia() {
  const params = useSearchParams();
  const next = siguienteFamilia(params.get("siguiente"));
  const [codigo, setCodigo] = useState(() => params.get("codigo") ?? "");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function fail(message: string) {
    setError(message);
    inputRef.current?.focus();
    inputRef.current?.select();
  }

  async function entrar(event: FormEvent) {
    event.preventDefault();
    if (!codigo.trim()) return fail("Escribe el código de la familia.");
    setEnviando(true);
    setError(null);
    try {
      const res = await fetch("/api/familia/entrar", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ codigo }),
      });
      if (res.ok) {
        // A full load: the page is drawn again with the cookie.
        window.location.assign(next);
        return;
      }
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      fail(body?.error ?? "No se ha podido entrar. Prueba otra vez.");
    } catch {
      fail("No se ha podido conectar. Comprueba la conexión y prueba otra vez.");
    }
    setEnviando(false);
  }

  return (
    <form onSubmit={entrar} noValidate className="flex w-full flex-col gap-3">
      <label htmlFor="codigo-familia" className="text-lg font-semibold">
        Código de la familia
      </label>
      <input
        ref={inputRef}
        id="codigo-familia"
        name="codigo"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        maxLength={32}
        value={codigo}
        onChange={(e) => setCodigo(e.target.value)}
        aria-invalid={error !== null || undefined}
        aria-describedby={error ? `${ERROR_ID} ${AYUDA_ID}` : AYUDA_ID}
        className={`${CAMPO} text-center font-(family-name:--font-codigo) text-2xl font-semibold tracking-[0.2em] uppercase aria-invalid:border-red-700 dark:aria-invalid:border-red-400`}
      />
      <p id={AYUDA_ID} className="text-sm text-zinc-700 dark:text-zinc-300">
        Son 10 letras y números. Os lo da el profe en papel o con un código QR.
      </p>
      {error && (
        <p
          id={ERROR_ID}
          role="alert"
          className="rounded-md bg-red-50 p-3 text-sm font-medium text-red-800 ring-1 ring-red-300 dark:bg-red-400/10 dark:text-red-300 dark:ring-red-400/30"
        >
          {error}
        </p>
      )}
      <button type="submit" disabled={enviando} className={`${BOTON_PRIMARIO} mt-1 px-4 py-3 text-lg`}>
        {enviando ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
