"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { BOTON_PRIMARIO, CAMPO } from "@/components/ui/estilos";
import { useT } from "@/lib/i18n/cliente";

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
 * tap «Entrar». A wrong code or too many attempts give a message in the family's language
 * (role="alert", #272), and the focus goes back to the field.
 */
export function FormularioFamilia() {
  const t = useT();
  const params = useSearchParams();
  const next = siguienteFamilia(params.get("siguiente"));
  const [codigo, setCodigo] = useState(() => params.get("codigo") ?? "");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  function fail(message: string) {
    setError(message);
    inputRef.current?.focus();
    inputRef.current?.select();
  }

  // The student's personal link (?codigo=…): signs in by itself, nothing to press.
  const enviadoSolo = useRef(false);
  useEffect(() => {
    if (enviadoSolo.current || !params.get("codigo")) return;
    enviadoSolo.current = true;
    formRef.current?.requestSubmit();
  }, [params]);

  async function entrar(event: FormEvent) {
    event.preventDefault();
    if (!codigo.trim()) return fail(t("familia.entrar.vacio"));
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
      fail(body?.error ?? t("familia.entrar.fallo"));
    } catch {
      fail(t("familia.entrar.sinConexion"));
    }
    setEnviando(false);
  }

  return (
    <form ref={formRef} onSubmit={entrar} noValidate className="flex w-full flex-col gap-3">
      <label htmlFor="codigo-familia" className="text-lg font-semibold">
        {t("familia.entrar.etiqueta")}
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
        className={`${CAMPO} text-center font-(family-name:--font-codigo) text-2xl font-semibold tracking-[0.2em] uppercase aria-invalid:border-red-700`}
      />
      <p id={AYUDA_ID} className="text-sm text-zinc-700">
        {t("familia.entrar.ayuda")}
      </p>
      {error && (
        <p
          id={ERROR_ID}
          role="alert"
          className="rounded-md bg-red-50 p-3 text-sm font-medium text-red-800 ring-1 ring-red-300"
        >
          {error}
        </p>
      )}
      <button type="submit" disabled={enviando} className={`${BOTON_PRIMARIO} mt-1 px-4 py-3 text-lg`}>
        {enviando ? t("familia.entrar.entrando") : t("familia.entrar.boton")}
      </button>
    </form>
  );
}

const NOMBRE_ERROR_ID = "nombre-familia-error";

/**
 * MODO_DEMO (#285): the family types the student's name instead of a code. No list of the
 * class's names: a family only ever sees its own child. Same errors and focus as the code.
 */
export function FormularioFamiliaNombre() {
  const t = useT();
  const params = useSearchParams();
  const next = siguienteFamilia(params.get("siguiente"));
  const [nombre, setNombre] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function fail(message: string) {
    setError(message);
    inputRef.current?.focus();
  }

  async function entrar(event: FormEvent) {
    event.preventDefault();
    if (!nombre.trim()) return fail(t("familia.entrar.vacioNombre"));
    setEnviando(true);
    setError(null);
    try {
      const res = await fetch("/api/familia/entrar", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ nombre }),
      });
      if (res.ok) {
        window.location.assign(next);
        return;
      }
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      fail(body?.error ?? t("familia.entrar.fallo"));
    } catch {
      fail(t("familia.entrar.sinConexion"));
    }
    setEnviando(false);
  }

  return (
    <form onSubmit={entrar} noValidate className="flex w-full flex-col gap-3">
      <label htmlFor="nombre-familia" className="text-lg font-semibold">
        {t("familia.entrar.etiquetaNombre")}
      </label>
      <input
        ref={inputRef}
        id="nombre-familia"
        // No `name` and no autocomplete: the browser must not offer, in its own dropdown, the names
        // typed before on this computer (other children of the class).
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        data-1p-ignore
        data-lpignore="true"
        maxLength={80}
        value={nombre}
        onChange={(e) => setNombre(e.target.value)}
        aria-invalid={error !== null || undefined}
        aria-describedby={error ? NOMBRE_ERROR_ID : undefined}
        className={`${CAMPO} text-xl aria-invalid:border-red-700`}
      />
      {error && (
        <p
          id={NOMBRE_ERROR_ID}
          role="alert"
          className="rounded-md bg-red-50 p-3 text-sm font-medium text-red-800 ring-1 ring-red-300"
        >
          {error}
        </p>
      )}
      <button type="submit" disabled={enviando} className={`${BOTON_PRIMARIO} mt-1 px-4 py-3 text-lg`}>
        {enviando ? t("familia.entrar.entrando") : t("familia.entrar.boton")}
      </button>
    </form>
  );
}
